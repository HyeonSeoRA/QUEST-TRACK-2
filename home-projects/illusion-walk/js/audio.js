// 소리: 파일 없이 Web Audio 로 합성 (배경 패드 + 효과음). 첫 클릭/터치 뒤에 켜진다.
(function (root) {
  'use strict';
  let ctx = null, master = null, music = null, sfx = null, reverb = null, muted = false, chords = null, timer = 0, chordIdx = 0, nextAt = 0;
  try { muted = localStorage.getItem('illusionWalk.muted') === '1'; } catch (e) { /* 저장소를 못 쓰는 환경 */ }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.3; music.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.8; sfx.connect(master);
    // 잔향: 감쇠하는 잡음을 임펄스 응답으로
    const len = ctx.sampleRate * 2.6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    reverb = ctx.createConvolver(); reverb.buffer = buf;
    const rg = ctx.createGain(); rg.gain.value = 0.55; reverb.connect(rg); rg.connect(master);
    nextAt = ctx.currentTime + 0.2;
    clearInterval(timer); timer = setInterval(schedule, 400);
  }

  function tone(freq, t, dur, type, vol, dest, attack) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfx); o.start(t); o.stop(t + dur + 0.05);
    return { o, g };
  }

  // 배경: 느린 화음 패드 + 가끔 울리는 종소리
  function schedule() {
    if (!ctx || !chords) return;
    while (nextAt < ctx.currentTime + 1.2) {
      const t = nextAt, ch = chords[chordIdx % chords.length], dur = 7;
      ch.forEach((f, k) => {
        [-6, 6].forEach((det) => {
          const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
          o.type = 'triangle'; o.frequency.value = f * (k === 0 ? 0.5 : 1); o.detune.value = det;
          lp.type = 'lowpass'; lp.frequency.value = 800;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 2.2); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.5);
          o.connect(lp); lp.connect(g); g.connect(music); g.connect(reverb);
          o.start(t); o.stop(t + dur + 1.6);
        });
      });
      const pent = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25];
      for (let n = 0; n < 3; n++) {
        const bt = t + 1 + Math.random() * 5.5, f = ch[Math.floor(Math.random() * ch.length)] * 2 * pent[Math.floor(Math.random() * pent.length)];
        const b = tone(f, bt, 2.2, 'sine', 0.05, music, 0.01); b.g.connect(reverb);
      }
      nextAt += dur; chordIdx++;
    }
  }

  const A = {
    init,
    theme(chordSet) { chords = chordSet; chordIdx = 0; if (ctx) nextAt = Math.max(nextAt, ctx.currentTime + 0.2); },
    isMuted: () => muted,
    setMuted(m) {
      muted = m; try { localStorage.setItem('illusionWalk.muted', m ? '1' : '0'); } catch (e) { /* 무시 */ }
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.05);
    },
    step(n) { // 걸을 때마다 음계 한 칸씩
      if (!ctx) return; const s = [523.3, 587.3, 659.3, 784, 880, 784, 659.3, 587.3];
      const t = ctx.currentTime; const x = tone(s[n % s.length], t, 0.22, 'sine', 0.13); x.g.connect(reverb);
    },
    link() { // 길이 이어지는 "찰칵" + 반짝이는 소리
      if (!ctx) return; const t = ctx.currentTime;
      tone(180, t, 0.08, 'square', 0.05); tone(1200, t, 0.05, 'square', 0.04);
      [784, 988, 1175, 1568].forEach((f, i) => { const x = tone(f, t + 0.06 + i * 0.07, 0.9, 'triangle', 0.1); x.g.connect(reverb); });
    },
    swoosh() {
      if (!ctx) return; const t = ctx.currentTime, len = ctx.sampleRate * 0.45, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(1800, t + 0.22); bp.frequency.exponentialRampToValueAtTime(500, t + 0.45);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      src.connect(bp); bp.connect(g); g.connect(sfx); src.start(t);
    },
    crank() {
      if (!ctx) return; const t = ctx.currentTime;
      for (let i = 0; i < 5; i++) tone(260 + (i % 2) * 40, t + i * 0.1, 0.06, 'square', 0.05);
      const x = tone(196, t + 0.45, 0.6, 'sine', 0.12); x.g.connect(reverb);
    },
    win() {
      if (!ctx) return; const t = ctx.currentTime;
      [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => { const x = tone(f, t + i * 0.11, 1.6, 'triangle', 0.13); x.g.connect(reverb); });
    },
    nope() { if (!ctx) return; const t = ctx.currentTime; tone(150, t, 0.18, 'sine', 0.15); tone(120, t + 0.09, 0.2, 'sine', 0.12); },
    hint() { if (!ctx) return; const t = ctx.currentTime; const x = tone(1046, t, 0.9, 'sine', 0.08); x.g.connect(reverb); const y = tone(1568, t + 0.12, 0.9, 'sine', 0.06); y.g.connect(reverb); },
    ui() { if (!ctx) return; tone(660, ctx.currentTime, 0.07, 'sine', 0.06); },
  };
  root.Sound = A;
})(this);
