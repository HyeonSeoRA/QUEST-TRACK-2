'use strict';
// =============================================================
//  소리 — 파일 없이 Web Audio 로 직접 만들어요.
// =============================================================

const Sfx = {
  ctx: null, master: null, musicGain: null,
  muted: false, quiet: false,   // quiet: 배경 화면(자동 플레이)일 때는 소리를 내지 않아요
  last: {},                     // 같은 소리가 너무 겹치지 않게 마지막으로 낸 시간
  noiseBuf: null,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, len);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },

  resume() { this.init(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  ok(name, gap) {
    if (!this.ctx || this.quiet || this.muted) return false;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < gap) return false;
    this.last[name] = now;
    return true;
  },

  // 음 하나: 종류, 시작 주파수, 끝 주파수, 길이, 크기
  tone(type, f0, f1, dur, vol, delay = 0, dest) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },

  // 잡음: 필터 종류, 시작/끝 주파수, 길이, 크기
  noise(ftype, f0, f1, dur, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = ftype;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },

  hit()    { if (this.ok('hit', 0.05)) { this.noise('bandpass', 1800, 500, 0.07, 0.16); this.tone('square', 220, 110, 0.05, 0.05); } },
  kill()   { if (this.ok('kill', 0.06)) { this.tone('triangle', 520, 140, 0.12, 0.10); this.noise('highpass', 2500, 900, 0.08, 0.07); } },
  gem()    { if (this.ok('gem', 0.04)) this.tone('sine', 880 + Math.random() * 500, 1500, 0.09, 0.07); },
  slash()  { if (this.ok('slash', 0.08)) { this.noise('bandpass', 700, 4200, 0.16, 0.20); this.tone('sine', 900, 300, 0.12, 0.03); } },
  blade()  { if (this.ok('blade', 0.12)) this.tone('triangle', 1500, 2100, 0.06, 0.035); },
  bolt()   { if (this.ok('bolt', 0.1)) { this.tone('sine', 620, 1500, 0.13, 0.07); this.tone('triangle', 1240, 2600, 0.1, 0.03); } },
  zap()    { if (this.ok('zap', 0.1)) { this.noise('highpass', 5000, 800, 0.22, 0.24); this.tone('sawtooth', 1700, 70, 0.2, 0.09); this.noise('lowpass', 300, 60, 0.4, 0.3, 0.03); } },
  meteorFall() { if (this.ok('mfall', 0.2)) this.noise('bandpass', 2600, 300, 0.5, 0.10); },
  boom()   { if (this.ok('boom', 0.1)) { this.noise('lowpass', 900, 50, 0.7, 0.55); this.tone('sine', 130, 30, 0.6, 0.4); } },
  frost()  { if (this.ok('frost', 0.2)) { this.noise('highpass', 3000, 7000, 0.5, 0.13); for (let i = 0; i < 5; i++) this.tone('sine', 1500 + i * 420, 2400 + i * 300, 0.25, 0.035, i * 0.045); } },
  holy()   { if (this.ok('holy', 0.4)) { this.tone('sine', 523, 523, 0.5, 0.04); this.tone('sine', 784, 784, 0.5, 0.03); } },
  hurt()   { if (this.ok('hurt', 0.15)) { this.tone('sawtooth', 300, 70, 0.25, 0.22); this.noise('lowpass', 1200, 200, 0.2, 0.3); } },
  roll()   { if (this.ok('roll', 0.1)) this.noise('bandpass', 400, 1600, 0.22, 0.14); },
  heal()   { if (this.ok('heal', 0.1)) { this.tone('sine', 523, 523, 0.14, 0.09); this.tone('sine', 784, 784, 0.2, 0.09, 0.08); } },
  select() { if (this.ok('sel', 0.03)) this.tone('square', 660, 880, 0.07, 0.05); },
  warn()   { if (this.ok('warn', 0.5)) for (let i = 0; i < 3; i++) this.tone('sawtooth', 190, 150, 0.3, 0.14, i * 0.4); },
  slam()   { if (this.ok('slam', 0.2)) { this.noise('lowpass', 500, 40, 0.8, 0.6); this.tone('sine', 90, 25, 0.7, 0.45); } },
  breath() { if (this.ok('breath', 0.3)) this.noise('bandpass', 500, 2200, 0.9, 0.28); },
  levelup() {
    if (!this.ok('lv', 0.2)) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone('triangle', f, f, 0.28, 0.11, i * 0.07); this.tone('sine', f * 2, f * 2, 0.2, 0.03, i * 0.07); });
  },
  win()  { if (this.ok('win', 1)) [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.13, i * 0.13)); },
  lose() { if (this.ok('lose', 1)) [392, 349, 311, 262, 196].forEach((f, i) => this.tone('sawtooth', f, f * 0.97, 0.5, 0.09, i * 0.22)); },

  // ---------- 배경 음악: 어두운 단조 반복 ----------
  musicOn: false, step: 0, nextT: 0, timer: null,
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true; this.step = 0; this.nextT = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 60);
  },
  stopMusic() { this.musicOn = false; clearInterval(this.timer); },
  schedule() {
    if (!this.ctx || this.quiet) return;
    const BASS = [110, 110, 87.3, 98, 110, 110, 130.8, 98];              // 라 라 파 솔 …
    const ARP = [[220, 261.6, 329.6], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7],
                 [220, 261.6, 329.6], [220, 293.7, 349.2], [261.6, 329.6, 392], [196, 246.9, 293.7]];
    const sp = 60 / 104 / 2;   // 8분음표 길이
    while (this.nextT < this.ctx.currentTime + 0.2) {
      const bar = Math.floor(this.step / 8) % 8, i = this.step % 8;
      const delay = this.nextT - this.ctx.currentTime;
      if (i === 0 || i === 3 || i === 6) this.tone('triangle', BASS[bar], BASS[bar], sp * 2.2, 0.5, delay, this.musicGain);
      const n = ARP[bar][[0, 1, 2, 1, 2, 1, 0, 2][i]];
      this.tone('sine', n * 2, n * 2, sp * 1.6, 0.16, delay, this.musicGain);
      if (i % 4 === 2) this.tone('square', n, n, sp * 0.9, 0.035, delay, this.musicGain);
      this.nextT += sp; this.step++;
    }
  },
};
