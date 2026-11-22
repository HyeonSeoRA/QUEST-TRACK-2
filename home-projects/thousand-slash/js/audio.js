/* 소리 — 파일 없이 WebAudio 로 만든 시네마틱 사운드. 잔향(리버브), 현·피리·태고·패드로 만든 음악과 질감 있는 효과음.
   음악은 전투가 시작되면 자동으로 격렬해져요(intensity). */
const Snd = (function () {
  'use strict';
  let ac = null, master = null, sfxBus = null, musBus = null, revIn = null, noiseBuf = null;
  let muted = false, rageMode = false;
  const vol = { music: 0.7, sfx: 0.85 };
  let cur = null, curName = '', nextT = 0, step = 0, timer = null, inten = 0, inten2 = 0;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.25;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
    master.connect(comp); comp.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    musBus = ac.createGain(); musBus.gain.value = vol.music * 0.55; musBus.connect(master);
    // 잔향: 소리가 공간에 울리는 느낌 (직접 만든 임펄스 응답)
    const rate = ac.sampleRate, len = Math.floor(rate * 2.6), ir = ac.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const conv = ac.createConvolver(); conv.buffer = ir;
    revIn = ac.createGain(); revIn.gain.value = 1;
    const wet = ac.createGain(); wet.gain.value = 0.42;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
    revIn.connect(lp); lp.connect(conv); conv.connect(wet); wet.connect(master);
    noiseBuf = ac.createBuffer(1, rate, rate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < rate; i++) nd[i] = Math.random() * 2 - 1;
    if (curName) { const n = curName; curName = ''; api.music(n); }
  }
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // 소리를 버스로 보내고, 일부는 잔향으로도 보내요
  function out(node, bus, rev) {
    node.connect(bus);
    if (rev && revIn) { const g = ac.createGain(); g.gain.value = rev; node.connect(g); g.connect(revIn); }
  }
  function env(g, t, a, peak, d, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, end || 0.0001), t + a + d);
  }
  function osc(type, f0, f1, dur, v, delay, bus, rev, attack) {
    if (!ac) return;
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    env(g, t, attack || 0.006, v, dur);
    o.connect(g); out(g, bus || sfxBus, rev); o.start(t); o.stop(t + dur + (attack || 0.006) + 0.05);
  }
  function noise(dur, v, ftype, f0, f1, delay, bus, rev, q, attack) {
    if (!ac) return;
    const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (q) f.Q.value = q;
    const g = ac.createGain(); env(g, t, attack || 0.004, v, dur);
    s.connect(f); f.connect(g); out(g, bus || sfxBus, rev);
    s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.06);
  }

  // ── 악기 ──
  function pad(m, t, dur, v) { // 천천히 열리는 현악 같은 패드
    const f = mtof(m);
    for (const det of [-7, 7]) {
      const o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      fl.type = 'lowpass'; fl.frequency.value = Math.min(1400, f * 3.2); fl.Q.value = 0.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(1.4, dur * 0.4)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.9);
      o.connect(fl); fl.connect(g); out(g, musBus, 0.7); o.start(t); o.stop(t + dur + 1.0);
    }
  }
  function pluck(m, t, v) { // 거문고/현 뜯는 소리
    const f = mtof(m), o = ac.createOscillator(), o2 = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o2.type = 'square'; o2.frequency.value = f * 2; const g2 = ac.createGain(); g2.gain.value = 0.18;
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(3600, t); fl.frequency.exponentialRampToValueAtTime(500, t + 0.5);
    env(g, t, 0.004, v, 0.55);
    o.connect(fl); o2.connect(g2); g2.connect(fl); fl.connect(g); out(g, musBus, 0.5);
    o.start(t); o2.start(t); o.stop(t + 0.7); o2.stop(t + 0.7);
  }
  function flute(m, t, dur, v) { // 대금/피리: 숨소리 섞인 사인파에 떨림
    const f = mtof(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sine'; o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f * 2; const g2 = ac.createGain(); g2.gain.value = 0.12;
    lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + 0.4); lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.1); g.gain.setValueAtTime(v, t + Math.max(0.12, dur - 0.18)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.2);
    o.connect(g); o2.connect(g2); g2.connect(g); out(g, musBus, 0.8);
    o.start(t); o2.start(t); lfo.start(t); o.stop(t + dur + 0.3); o2.stop(t + dur + 0.3); lfo.stop(t + dur + 0.3);
    // 숨소리
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const bf = ac.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = f * 2.2; bf.Q.value = 3;
    const ng = ac.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(v * 0.35, t + 0.06); ng.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    s.connect(bf); bf.connect(ng); out(ng, musBus, 0.6); s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.2);
  }
  function bass(m, t, dur, v) {
    const f = mtof(m), o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f; env(g, t, 0.02, v, dur);
    o.connect(g); out(g, musBus, 0.1); o.start(t); o.stop(t + dur + 0.1);
  }
  function taiko(t, v, f0) { // 태고: 깊이 울리는 북소리
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0 || 120, t); o.frequency.exponentialRampToValueAtTime((f0 || 120) * 0.38, t + 0.32);
    env(g, t, 0.004, v, 0.42); o.connect(g); out(g, musBus, 0.55); o.start(t); o.stop(t + 0.5);
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 900;
    const ng = ac.createGain(); env(ng, t, 0.002, v * 0.5, 0.08); s.connect(fl); fl.connect(ng); out(ng, musBus, 0.4); s.start(t, Math.random() * 0.3); s.stop(t + 0.15);
  }
  function rim(t, v) { // 딱 하는 가벼운 소리
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 2400; fl.Q.value = 2;
    const g = ac.createGain(); env(g, t, 0.001, v, 0.06); s.connect(fl); fl.connect(g); out(g, musBus, 0.3); s.start(t, Math.random() * 0.3); s.stop(t + 0.1);
  }
  function gong(t, v, f) { // 종/징
    for (const [k, a] of [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.9, 0.12]]) osc('sine', f * k, f * k * 0.998, 2.6, v * a, t, sfxBus, 0.8, 0.004);
  }

  // ── 곡 ──  scale: 음계(반음), prog: 마디마다 뿌리음 이동, pluck: 16칸 뜯음 패턴(음계 번호), melody: 64칸 선율('.'쉼,'-'길게), taiko: 16칸 북 패턴(D 큰북 k 작은 소리)
  const YO = [0, 2, 5, 7, 9], MIYAKO = [0, 1, 5, 7, 8], MINP = [0, 3, 5, 7, 10], RYUKYU = [0, 4, 5, 7, 11];
  const TRACKS = {
    menu: { bpm: 70, root: 50, sc: YO, prog: [0, -2, -5, -7], pluck: '0...2...4...2...', melody: '4-------3-------2-----0.4-------5-------4---3-2-0-------2-------3-------4---5-4-2-------', taiko: '................', bassOn: false, lead: 'flute' },
    s1: { bpm: 86, root: 50, sc: MIYAKO, prog: [0, -2, -5, -4], pluck: '0.2.3.2.0.2.3.5.', melody: '3-----2.3-----0.2-----1.0-------3-----2.3-----5.4-----3.2---0-----', taiko: 'D.....k.D...k...', bassOn: true, lead: 'flute' },
    s2: { bpm: 76, root: 47, sc: YO, prog: [0, 3, -2, -5], pluck: '0...2...4...3...', melody: '4-----3.2-----0.2-----3.4---------4-----5.4-----2.0-----2.3-------', taiko: 'D.......k...D...', bassOn: true, lead: 'flute' },
    s3: { bpm: 100, root: 52, sc: MIYAKO, prog: [0, 1, -2, -4], pluck: '0.0.2.0.3.0.2.3.', melody: '3-3-4-3.2---1.0---2-3-4-3.5-----3-3-4-3.2---1.0---------', taiko: 'D..k..D.D..k.kD.', bassOn: true, lead: 'flute' },
    s4: { bpm: 66, root: 45, sc: MINP, prog: [0, -2, -4, -7], pluck: '0...3...2...4...', melody: '5-------3-----2.0-------2-----3.4---------5-------6-----5.4-3-----2---', taiko: 'D...............', bassOn: true, lead: 'flute' },
    s5: { bpm: 94, root: 48, sc: RYUKYU, prog: [0, 1, -2, -4], pluck: '0.2.0.3.0.2.4.3.', melody: '2-----3.4-----2.0-----2.3---------4-----5.6-----4.3-----2---0-----', taiko: 'D.k.D.k.D...k.D.', bassOn: true, lead: 'flute' },
    s6: { bpm: 104, root: 47, sc: MIYAKO, prog: [0, -4, 1, -2], pluck: '0.2.0.3.0.2.3.4.', melody: '4-3-4-5.3-----2.3-4-5-6.4-----3.4-5-6-7.5-3---4-3-2-0.-----------', taiko: 'D.kkD.k.D.kkD.kD', bassOn: true, lead: 'flute' },
    boss: { bpm: 118, root: 46, sc: MIYAKO, prog: [0, 0, 1, -2], pluck: '0.0.2.0.3.0.2.3.', melody: '3-4-5-4.3-2-1-2.3-4-5-4.6-5-4-3.3-4-5-4.3-2-1-2.0-1-2-3.4-3-2-1.', taiko: 'D.kDD.k.D.kDD.kD', bassOn: true, lead: 'flute' },
    final: { bpm: 126, root: 45, sc: MIYAKO, prog: [0, 1, -4, -2], pluck: '0.2.3.2.0.2.4.3.', melody: '5-4-3-5.4-3-2-3.5-4-3-5.6-5-4-3.5-6-7-6.5-4-3-4.5-3-2-1.0-1-2-3.', taiko: 'DkkDD.kDDkkDD.kD', bassOn: true, lead: 'flute' },
    ending: { bpm: 64, root: 50, sc: YO, prog: [0, -2, -5, 0], pluck: '0...2...4...2...', melody: '4-------5-------7-----5.4-------2-------0-----2.4-------5-------7---------------', taiko: '................', bassOn: false, lead: 'flute' }
  };
  const degSemi = (sc, d) => sc[d % sc.length] + 12 * Math.floor(d / sc.length);

  function sched() { try { schedInner(); } catch (e) { if (window.console) console.warn('[audio] sched', e); nextT = ac ? ac.currentTime + 0.1 : 0; } }
  function schedInner() {
    if (!ac || !cur) return;
    const tr = cur, bpm = tr.bpm * (rageMode ? 1.06 : 1), spb = 60 / bpm / 4;
    inten += (inten2 - inten) * 0.04;
    while (nextT < ac.currentTime + 0.18) {
      const t = nextT, s = step & 15, bar = (step >> 4) & 3, ls = step & 63, r = tr.root + tr.prog[bar];
      const bat = inten > 0.5;
      // 패드: 마디 첫 박에 긴 화음
      if (s === 0) { const L = spb * 16; pad(r, t, L, 0.05); pad(r + 7, t, L, 0.035); pad(r + 14, t, L, 0.03); if (bat) pad(r - 12, t, L, 0.05); }
      // 뜯는 현
      const pc = tr.pluck[s];
      if (pc !== '.') pluck(r + 12 + degSemi(tr.sc, +pc), t, bat ? 0.1 : 0.06);
      // 베이스
      if (tr.bassOn && bat && (s === 0 || s === 8 || (s === 12 && tr.bpm > 90))) bass(r - 12, t, spb * 6, 0.22);
      // 태고
      if (bat) { const tk = tr.taiko[s]; if (tk === 'D') taiko(t, 0.5, 112); else if (tk === 'k') rim(t, 0.16); }
      else if (tr.taiko[s] === 'D' && s === 0 && inten > 0.15) taiko(t, 0.18, 100);
      // 선율
      const lc = tr.melody[ls];
      if (lc && lc !== '.' && lc !== '-') {
        let len = 1; while (tr.melody[(ls + len) & 63] === '-' && len < 12) len++;
        flute(r + 24 + degSemi(tr.sc, +lc), t, spb * len * 0.95, bat ? 0.09 : 0.065);
      }
      nextT += spb; step++;
    }
  }
  function startTimer() { if (!timer) timer = setInterval(sched, 25); }

  function chord(notes, wave, v, dur, gap) { notes.forEach((m, i) => osc(wave || 'triangle', mtof(m), mtof(m), dur, v, (gap || 0) * i, sfxBus, 0.9, 0.02)); }
  function bell(m, d, v) { osc('sine', mtof(m), mtof(m) * 0.999, 1.4, v, d, sfxBus, 0.9, 0.004); osc('sine', mtof(m) * 2.76, mtof(m) * 2.75, 0.8, v * 0.3, d, sfxBus, 0.9, 0.004); }

  const api = {
    init,
    setVol(kind, v) { vol[kind] = v; if (kind === 'music' && musBus) musBus.gain.value = v * 0.55; if (kind === 'sfx' && sfxBus) sfxBus.gain.value = v; },
    getVol: k => vol[k],
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; return muted; },
    isMuted() { return muted; },
    isReady() { return !!ac; },

    music(name) {
      if (name === curName && cur) return;
      curName = name; cur = name ? TRACKS[name] : null; step = 0;
      if (ac) nextT = ac.currentTime + 0.1;
      if (cur) startTimer();
    },
    musicStop() { cur = null; curName = ''; },
    intensity(v) { inten2 = v; },
    setRage(v) { rageMode = !!v; },
    duck(sec) { if (!ac || !musBus) return; const t = ac.currentTime; musBus.gain.cancelScheduledValues(t); musBus.gain.setValueAtTime(0.02, t); musBus.gain.linearRampToValueAtTime(vol.music * 0.55, t + sec); },

    // ── 전투 ──
    slash(i) { noise(0.16 + i * 0.05, 0.3, 'bandpass', 3600 - i * 600, 700, 0, sfxBus, 0.25, 1.1, 0.02); if (i > 1) osc('sine', 90, 50, 0.3, 0.2, 0.02); if (ac) { osc('sine', 2600 + i * 200, 2400, 0.1, 0.018, 0.02, sfxBus, 0.5); } },
    hit(l) { noise(0.07, 0.4 + l * 0.1, 'lowpass', 4500, 400); osc('sine', 170 - l * 25, 48, 0.14 + l * 0.05, 0.55 + l * 0.12); if (l > 1) { osc('sine', 80, 34, 0.35, 0.35, 0, sfxBus, 0.4); noise(0.12, 0.2, 'highpass', 5000, 9000); } },
    block() { for (const f of [1250, 1880, 2750]) osc('sine', f, f * 0.995, 0.28, 0.07, 0, sfxBus, 0.5); noise(0.05, 0.25, 'highpass', 4000, 9000); },
    kill() { osc('sine', 420, 60, 0.3, 0.2, 0, sfxBus, 0.5); noise(0.22, 0.3, 'bandpass', 2600, 500, 0, sfxBus, 0.4, 0.8); },
    hurt() { osc('sine', 210, 62, 0.3, 0.42); noise(0.18, 0.35, 'lowpass', 2200, 250); osc('triangle', 520, 300, 0.12, 0.05); },
    dash() { noise(0.22, 0.28, 'highpass', 700, 5500, 0, sfxBus, 0.2, 0.8, 0.04); },
    jump() { noise(0.12, 0.12, 'bandpass', 500, 1200, 0, sfxBus, 0.1, 1, 0.03); },
    land() { osc('sine', 110, 50, 0.1, 0.25); noise(0.07, 0.15, 'lowpass', 900, 200); },
    tell() { osc('sine', 520, 780, 0.12, 0.05, 0, sfxBus, 0.5, 0.02); },
    throwk() { noise(0.1, 0.18, 'bandpass', 3200, 1600, 0, sfxBus, 0.1, 2); },
    explode() { noise(0.5, 0.55, 'lowpass', 2800, 70, 0, sfxBus, 0.6); osc('sine', 100, 30, 0.55, 0.7, 0, sfxBus, 0.5); },
    shock() { osc('sine', 110, 32, 0.6, 0.7, 0, sfxBus, 0.5); noise(0.4, 0.4, 'lowpass', 1500, 80); },
    soul() { osc('sine', 1500 + Math.random() * 700, 2400, 0.1, 0.025, 0, sfxBus, 0.8, 0.004); },
    smash() { noise(0.2, 0.45, 'bandpass', 1500, 320, 0, sfxBus, 0.3, 0.7); osc('sine', 190, 70, 0.12, 0.2); },
    pick() { bell(79, 0, 0.1); bell(86, 0.08, 0.08); },
    special() { noise(0.5, 0.35, 'bandpass', 500, 4500, 0, sfxBus, 0.5, 0.6, 0.15); osc('sine', 82, 36, 0.55, 0.55, 0.12, sfxBus, 0.5); chord([57, 64, 69], 'sine', 0.05, 0.8, 0.02); },
    rage() {
      osc('sawtooth', 60, 240, 1.1, 0.1, 0, sfxBus, 0.6, 0.3); noise(1.1, 0.3, 'bandpass', 300, 4800, 0, sfxBus, 0.6, 0.6, 0.4);
      if (ac) { taiko(ac.currentTime + 0.45, 0.8, 100); taiko(ac.currentTime + 0.62, 0.8, 85); gong(ac.currentTime + 0.5, 0.12, 110); }
    },
    rageEnd() { osc('sine', 300, 70, 0.7, 0.18, 0, sfxBus, 0.6); },
    boss() { gong(ac ? ac.currentTime : 0, 0.18, 70); osc('sawtooth', 55, 40, 1.6, 0.08, 0, sfxBus, 0.6, 0.4); },
    siren() { if (ac) gong(ac.currentTime, 0.14, 82); },
    milestone() { bell(76, 0, 0.1); bell(83, 0.1, 0.09); },

    // ── 화면 전환·메뉴 ──
    ui() { osc('sine', 760, 700, 0.06, 0.05, 0, sfxBus, 0.3); noise(0.03, 0.08, 'bandpass', 2600, 1800); },
    move() { noise(0.03, 0.07, 'bandpass', 2000, 1500); osc('sine', 560, 540, 0.04, 0.025); },
    back() { osc('sine', 440, 360, 0.08, 0.05, 0, sfxBus, 0.3); },
    start() { bell(69, 0, 0.12); bell(76, 0.12, 0.1); bell(81, 0.26, 0.09); if (ac) taiko(ac.currentTime, 0.5, 100); },
    ready() { bell(74, 0, 0.1); },
    stageIntro() { this.duck(2.6); if (ac) { gong(ac.currentTime, 0.14, 98); chord([50, 57, 62], 'sine', 0.06, 2.4, 0.15); } },
    tick() { noise(0.02, 0.05, 'bandpass', 3200, 2800); },
    bonus() { bell(88, 0, 0.05); },
    clear() { this.duck(5); [62, 66, 69, 74, 78, 81].forEach((m, i) => bell(m, i * 0.16, 0.1)); if (ac) chord([50, 57, 62, 66], 'sine', 0.05, 3.4, 0.05); },
    cont() { osc('sine', 330, 330, 0.12, 0.06); },
    over() { this.musicStop(); osc('sine', 150, 40, 2.4, 0.3, 0, sfxBus, 0.8, 0.05); noise(1.6, 0.15, 'lowpass', 900, 60, 0, sfxBus, 0.8, 0.5, 0.2); if (ac) gong(ac.currentTime + 0.1, 0.12, 62); },
    win() { this.duck(6); [50, 57, 62, 66, 69, 74].forEach((m, i) => bell(m + 12, i * 0.2, 0.1)); if (ac) chord([50, 57, 62, 66], 'sine', 0.06, 4, 0.1); },
    hiscore() { bell(86, 0, 0.08); bell(93, 0.1, 0.07); },
    coin() { bell(84, 0, 0.07); },
    oneup() { bell(84, 0, 0.1); bell(91, 0.1, 0.1); }
  };
  // 소리는 브라우저마다 까다로워서, 어디선가 실패해도 게임이 멈추거나 오류창이 뜨지 않게 감싸요
  for (const k in api) {
    if (typeof api[k] !== 'function') continue;
    const f = api[k];
    api[k] = function () { try { return f.apply(api, arguments); } catch (e) { if (window.console) console.warn('[audio]', k, e); } };
  }
  return api;
})();
