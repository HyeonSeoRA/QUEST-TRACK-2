// 열두 번째 종 — 소리 (모두 Web Audio 로 그 자리에서 합성)
// 음악은 오르골 + 시계 소리. 메아리가 늘어날 때마다 악기가 하나씩 더해져요.
(function (root) {
  'use strict';

  let ctx = null, master, musicBus, sfxBus, reverb, revSend, layerGains = [];
  let musicOn = true, sfxOn = true;
  let timer = null, nextTime = 0, stepIdx = 0;
  let song = null, layersWanted = 0;

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // 곡: 화음(미디 번호)과 빠르기. 한 화음 = 한 마디(16분음표 16개)
  const SONGS = {
    title: { bpm: 66, chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], mel: [76, 74, 72, 71, 72, 74, 76, 79, 77, 76, 74, 72, 71, 72, 74, 72] },
    act1: { bpm: 72, chords: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], mel: [76, 72, 71, 72, 77, 76, 72, 69, 76, 79, 77, 76, 74, 71, 67, 71] },
    act2: { bpm: 76, chords: [[50, 57, 62, 65], [46, 58, 62, 65], [43, 55, 58, 62], [45, 57, 61, 64]], mel: [74, 77, 76, 74, 74, 73, 70, 77, 74, 70, 67, 70, 69, 73, 76, 73] },
    act3: { bpm: 80, chords: [[40, 55, 59, 64], [36, 55, 60, 64], [45, 57, 60, 64], [47, 54, 59, 63]], mel: [79, 76, 71, 76, 79, 81, 79, 76, 72, 76, 81, 84, 83, 78, 75, 78] },
    finale: { bpm: 84, chords: [[45, 57, 60, 64], [41, 57, 60, 65], [36, 55, 60, 64], [40, 56, 59, 64]], mel: [81, 79, 76, 72, 77, 76, 72, 69, 79, 76, 72, 76, 80, 76, 71, 68] },
  };

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    master.connect(comp); comp.connect(ctx.destination);

    reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(3.2, 2.6);
    const revOut = ctx.createGain(); revOut.gain.value = 0.55;
    reverb.connect(revOut); revOut.connect(master);
    revSend = ctx.createGain(); revSend.gain.value = 1; revSend.connect(reverb);

    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.55 : 0;
    musicBus.connect(master);
    const mSend = ctx.createGain(); mSend.gain.value = 0.7; musicBus.connect(mSend); mSend.connect(revSend);

    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 0.9 : 0;
    sfxBus.connect(master);
    const sSend = ctx.createGain(); sSend.gain.value = 0.35; sfxBus.connect(sSend); sSend.connect(revSend);

    for (let i = 0; i < 4; i++) {
      const g = ctx.createGain(); g.gain.value = i === 0 ? 1 : 0; g.connect(musicBus); layerGains.push(g);
    }
    setLayers(layersWanted);
    if (song) { stepIdx = 0; nextTime = ctx.currentTime + 0.1; }
    timer = setInterval(schedule, 25);
  }

  function makeImpulse(sec, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * sec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < rate * 0.01 ? i / (rate * 0.01) : 1);
    }
    return buf;
  }

  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; return s;
  }

  // ───── 악기 ─────
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(type, f, t, dur, dest, peak, a = 0.003, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune;
    const g = ctx.createGain(); env(g, t, a, peak, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + dur + 0.05);
    return o;
  }
  function musicBox(m, t, vel, dest) {
    const f = mtof(m);
    osc('sine', f, t, 1.6, dest, 0.16 * vel);
    osc('sine', f * 4.02, t, 0.35, dest, 0.035 * vel);
    osc('triangle', f * 2, t, 0.6, dest, 0.03 * vel);
  }
  function bell(f, t, vel, len, dest) {
    const parts = [[1, 1], [2.0, 0.5], [2.41, 0.42], [3.0, 0.3], [4.17, 0.22], [5.43, 0.14], [6.8, 0.08]];
    for (const [r, a] of parts) osc('sine', f * r, t, len * (1.2 - r * 0.12), dest, 0.12 * vel * a, 0.004);
    osc('sine', f * 0.5, t, len * 1.1, dest, 0.05 * vel, 0.01);
  }
  function pad(ms, t, dur, dest) {
    for (const m of ms) {
      for (const dt of [-7, 7]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.3;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.011, t + dur * 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
        o.connect(lp); lp.connect(g); g.connect(dest);
        o.start(t); o.stop(t + dur * 1.1);
      }
    }
  }
  function bass(m, t, dur, dest) {
    const f = mtof(m);
    osc('sine', f, t, dur, dest, 0.22, 0.01);
    osc('triangle', f * 2, t, dur * 0.5, dest, 0.04, 0.01);
  }
  function tick(t, hi, dest, vol = 0.05) {
    const n = noise();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = hi ? 3400 : 2300; bp.Q.value = 6;
    const g = ctx.createGain(); env(g, t, 0.001, vol, 0.035);
    n.connect(bp); bp.connect(g); g.connect(dest); n.start(t); n.stop(t + 0.06);
  }

  // ───── 음악 스케줄 ─────
  function schedule() {
    if (!ctx || !song) return;
    const sixteenth = 60 / song.bpm / 4;
    while (nextTime < ctx.currentTime + 0.15) {
      if (nextTime < ctx.currentTime - 0.2) nextTime = ctx.currentTime + 0.02;
      playStep(stepIdx, nextTime, sixteenth);
      nextTime += sixteenth;
      stepIdx++;
    }
  }
  function playStep(i, t, sx) {
    const bar = Math.floor(i / 16) % song.chords.length;
    const s = i % 16;
    const ch = song.chords[bar];
    const L0 = layerGains[0], L1 = layerGains[1], L2 = layerGains[2], L3 = layerGains[3];
    // 시계 똑딱 (박마다)
    if (s % 4 === 0) tick(t, (s / 4) % 2 === 0, L0, s === 0 ? 0.06 : 0.04);
    // 오르골 아르페지오 (8분음표)
    if (s % 2 === 0) {
      const pat = [1, 2, 3, 2, 1, 3, 2, 3];
      const idx = pat[(s / 2) % 8];
      const m = ch[idx] + 12;
      musicBox(m, t, s === 0 ? 1 : 0.7, L0);
    }
    if (s === 0) pad(ch.slice(1), t, sx * 16, L0);
    // 1층: 낮은 소리
    if (s === 0 || s === 8) bass(ch[0], t, sx * 7, L1);
    if (s === 14) bass(ch[0] + 7, t, sx * 2, L1);
    // 2층: 종소리 선율 (4분음표)
    if (s % 4 === 0) {
      const m = song.mel[(bar * 4 + s / 4) % song.mel.length];
      bell(mtof(m), t, 0.55, 1.4, L2);
    }
    // 3층: 반짝이는 16분음표
    if (s % 2 === 1) {
      const m = ch[1 + (i * 5 + s) % 3] + 24;
      musicBox(m, t, 0.28 + (s % 4 === 0 ? 0.15 : 0), L3);
    }
  }

  function playSong(name) {
    if (!ctx) { song = SONGS[name]; return; }
    if (song === SONGS[name]) return;
    song = SONGS[name];
    stepIdx = 0;
    nextTime = ctx.currentTime + 0.1;
  }
  function setLayers(n) {
    layersWanted = n;
    if (!ctx) return;
    for (let i = 1; i < 4; i++) {
      layerGains[i].gain.setTargetAtTime(i <= n ? (i === 3 ? 0.7 : 1) : 0, ctx.currentTime, 0.6);
    }
  }
  function setMusic(on) {
    musicOn = on;
    if (ctx) musicBus.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.1);
  }
  function setSfx(on) {
    sfxOn = on;
    if (ctx) sfxBus.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
  }
  function duck(amount, time) {
    if (!ctx) return;
    const g = musicBus.gain, now = ctx.currentTime, base = musicOn ? 0.55 : 0;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(base * amount, now + 0.08);
    g.setTargetAtTime(base, now + time, 0.4);
  }

  // ───── 효과음 ─────
  let stepFlip = false;
  const CH_NOTE = [72, 76, 79];
  const S = {
    step() {
      if (!ctx) return; const t = ctx.currentTime;
      stepFlip = !stepFlip;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(stepFlip ? 620 : 520, t);
      o.frequency.exponentialRampToValueAtTime(stepFlip ? 380 : 320, t + 0.05);
      const g = ctx.createGain(); env(g, t, 0.002, 0.09, 0.07);
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.1);
      tick(t, stepFlip, sfxBus, 0.06);
    },
    wait() {
      if (!ctx) return; const t = ctx.currentTime;
      tick(t, true, sfxBus, 0.05); tick(t + 0.08, false, sfxBus, 0.03);
    },
    bump() {
      if (!ctx) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.1);
      const g = ctx.createGain(); env(g, t, 0.002, 0.22, 0.12);
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.16);
    },
    push() {
      if (!ctx) return; const t = ctx.currentTime;
      const n = noise(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(300, t + 0.16);
      const g = ctx.createGain(); env(g, t, 0.01, 0.16, 0.16);
      n.connect(lp); lp.connect(g); g.connect(sfxBus); n.start(t); n.stop(t + 0.25);
      osc('sine', 90, t, 0.12, sfxBus, 0.12);
    },
    fill() {
      if (!ctx) return; const t = ctx.currentTime;
      osc('sine', 70, t, 0.35, sfxBus, 0.35, 0.005);
      const n = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
      const g = ctx.createGain(); env(g, t + 0.05, 0.05, 0.08, 0.6);
      n.connect(bp); bp.connect(g); g.connect(sfxBus); n.start(t); n.stop(t + 0.8);
    },
    channel(ch, on) {
      if (!ctx) return; const t = ctx.currentTime;
      const base = CH_NOTE[ch] || 72;
      tick(t, true, sfxBus, 0.08);
      if (on) { musicBox(base, t + 0.02, 0.9, sfxBus); musicBox(base + 7, t + 0.09, 0.8, sfxBus); }
      else { musicBox(base + 7, t + 0.02, 0.6, sfxBus); musicBox(base - 5, t + 0.09, 0.6, sfxBus); }
      // 문 미끄러지는 소리
      const n = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 4;
      bp.frequency.setValueAtTime(on ? 1200 : 2600, t); bp.frequency.exponentialRampToValueAtTime(on ? 3000 : 900, t + 0.25);
      const g = ctx.createGain(); env(g, t, 0.03, 0.05, 0.25);
      n.connect(bp); bp.connect(g); g.connect(sfxBus); n.start(t); n.stop(t + 0.35);
    },
    lever() {
      if (!ctx) return; const t = ctx.currentTime;
      tick(t, false, sfxBus, 0.12); tick(t + 0.05, true, sfxBus, 0.1);
      osc('square', 220, t, 0.05, sfxBus, 0.03);
    },
    rewind() {
      if (!ctx) return; const t = ctx.currentTime;
      duck(0.15, 0.9);
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.8);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 8;
      lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(200, t + 0.8);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      o.connect(lp); lp.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.9);
      const n = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5;
      bp.frequency.setValueAtTime(5000, t); bp.frequency.exponentialRampToValueAtTime(400, t + 0.8);
      const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(0.12, t + 0.5); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      n.connect(bp); bp.connect(g2); g2.connect(sfxBus); n.start(t); n.stop(t + 0.9);
      // 빠르게 거꾸로 도는 시계
      for (let i = 0; i < 10; i++) tick(t + i * 0.07, i % 2 === 0, sfxBus, 0.05);
    },
    spawn(idx) {
      if (!ctx) return; const t = ctx.currentTime;
      const base = [72, 76, 79][idx % 3];
      [0, 4, 7, 12].forEach((d, i) => musicBox(base + d, t + i * 0.06, 0.8, sfxBus));
    },
    toll() {
      if (!ctx) return; const t = ctx.currentTime;
      duck(0.3, 1.5);
      bell(mtof(45), t, 1.6, 4.5, sfxBus);
      bell(mtof(57), t + 0.01, 0.6, 3, sfxBus);
    },
    caught() {
      if (!ctx) return; const t = ctx.currentTime;
      duck(0.3, 0.8);
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = i % 2 ? 330 : 440;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
        const g = ctx.createGain(); env(g, t + i * 0.12, 0.005, 0.05, 0.1);
        o.connect(lp); lp.connect(g); g.connect(sfxBus); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.15);
      }
      osc('sine', 60, t, 0.3, sfxBus, 0.3);
    },
    erase() {
      if (!ctx) return; const t = ctx.currentTime;
      [96, 91, 88, 84, 79, 76].forEach((m, i) => osc('sine', mtof(m), t + i * 0.045, 0.4, sfxBus, 0.05));
      const n = noise(); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
      const g = ctx.createGain(); env(g, t, 0.01, 0.06, 0.4);
      n.connect(hp); hp.connect(g); g.connect(sfxBus); n.start(t); n.stop(t + 0.5);
    },
    win() {
      if (!ctx) return; const t = ctx.currentTime;
      duck(0.1, 3.2);
      bell(mtof(57), t, 1.4, 5, sfxBus);
      bell(mtof(64), t + 0.02, 0.8, 4, sfxBus);
      [69, 72, 76, 81, 84, 88].forEach((m, i) => musicBox(m, t + 0.35 + i * 0.09, 0.9, sfxBus));
    },
    ui() { if (ctx) tick(ctx.currentTime, true, sfxBus, 0.05); },
    star(i) { if (ctx) bell(mtof([76, 79, 84][i] || 84), ctx.currentTime, 0.7, 1.6, sfxBus); },
    grandBell() {
      if (!ctx) return; const t = ctx.currentTime;
      duck(0.05, 6);
      for (let k = 0; k < 3; k++) {
        bell(mtof(43), t + k * 1.6, 2, 6, sfxBus);
        bell(mtof(55), t + k * 1.6 + 0.01, 0.8, 4, sfxBus);
      }
    },
  };

  root.Sound = Object.assign({ init, playSong, setLayers, setMusic, setSfx, get musicOn() { return musicOn; }, get sfxOn() { return sfxOn; } }, S);
})(this);
