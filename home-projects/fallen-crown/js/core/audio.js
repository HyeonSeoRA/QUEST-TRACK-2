'use strict';
// 소리 — 파일 없이 Web Audio 로 직접 만들어요 (효과음 + 보스마다 다른 음악)
const Snd = (() => {
  let ac = null, master, sfxBus, musBus, revIn, noiseBuf;
  let muted = false;
  const last = {};

  function unlock() {
    if (!ac) { try { init(); } catch (e) { return; } }
    if (ac.state === 'suspended') ac.resume();
  }
  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(ac.destination);
    master = ac.createGain(); master.connect(comp);
    sfxBus = ac.createGain(); sfxBus.connect(master);
    musBus = ac.createGain(); musBus.connect(master);
    const rev = ac.createConvolver();
    rev.buffer = impulse(3.2, 2.4);
    revIn = ac.createGain(); revIn.gain.value = 0.55;
    revIn.connect(rev); rev.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolume();
    if (Music._pending) { const p = Music._pending; Music._pending = null; Music.play(p); }
  }
  function applyVolume() {
    if (!ac) return;
    const s = Save.d.settings;
    master.gain.value = muted ? 0 : s.volume;
    musBus.gain.value = s.music;
  }
  function impulse(sec, decay) {
    const len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }
  function out(node, bus, rv) {
    node.connect(bus || sfxBus);
    if (rv) { const g = ac.createGain(); g.gain.value = rv; node.connect(g); g.connect(revIn); }
  }
  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.01, dur));
  }
  function tone(o) {
    if (!ac) return;
    const t = o.t || ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + (o.slide || o.dur));
    if (o.detune) osc.detune.value = o.detune;
    const g = ac.createGain();
    env(g, t, o.a || 0.004, o.vol || 0.3, o.dur);
    osc.connect(g);
    let lastN = g;
    if (o.lp) {
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 0.7;
      g.connect(f); lastN = f;
    }
    out(lastN, o.bus, o.rev);
    osc.start(t); osc.stop(t + o.dur + 0.1);
  }
  function noise(o) {
    if (!ac) return;
    const t = o.t || ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = o.ft || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    f.Q.value = o.q || 1;
    const g = ac.createGain();
    env(g, t, o.a || 0.003, o.vol || 0.3, o.dur);
    src.connect(f); f.connect(g);
    out(g, o.bus, o.rev);
    src.start(t, Math.random() * 1.5); src.stop(t + o.dur + 0.1);
  }
  // 같은 소리가 한 프레임에 여러 번 겹치지 않게
  function gate(name, ms) {
    const now = performance.now();
    if (last[name] && now - last[name] < ms) return false;
    last[name] = now; return true;
  }
  function metal(f, vol, dur, rv) {
    [1, 2.76, 5.4, 8.9].forEach((p, i) => tone({ type: 'sine', f: f * p, dur: dur / (1 + i * 0.6), vol: vol / (1 + i), rev: rv }));
  }

  const S = {
    swing(h = 0) { if (!gate('swing', 40)) return; noise({ dur: 0.12 + h * 0.14, vol: 0.16 + h * 0.08, f: 700 - h * 250, f1: 2400 - h * 900, q: 1.4 }); },
    hit(h = 0) {
      if (!gate('hit', 30)) return;
      noise({ dur: 0.14, vol: 0.5, f: 900, f1: 150, ft: 'lowpass', q: 0.8 });
      tone({ type: 'triangle', f: 160 - h * 40, f1: 45, dur: 0.18 + h * 0.1, vol: 0.5 + h * 0.15 });
      noise({ dur: 0.04, vol: 0.2, f: 3500, ft: 'highpass' });
    },
    hurt() {
      if (!gate('hurt', 60)) return;
      noise({ dur: 0.2, vol: 0.55, f: 700, f1: 120, ft: 'lowpass' });
      tone({ type: 'sawtooth', f: 180, f1: 60, dur: 0.25, vol: 0.25, lp: 900 });
    },
    clang() { if (!gate('clang', 40)) return; metal(620 + Math.random() * 80, 0.22, 0.5, 0.3); noise({ dur: 0.05, vol: 0.3, f: 4000, ft: 'highpass' }); },
    block() { if (!gate('block', 40)) return; metal(330, 0.25, 0.4, 0.2); noise({ dur: 0.1, vol: 0.35, f: 600, ft: 'lowpass' }); },
    parry() {
      metal(980, 0.3, 1.2, 0.7);
      tone({ type: 'triangle', f: 1400, f1: 2800, dur: 0.5, vol: 0.12, rev: 0.6 });
      noise({ dur: 0.08, vol: 0.4, f: 5000, ft: 'highpass' });
    },
    crit() {
      noise({ dur: 0.3, vol: 0.6, f: 500, f1: 80, ft: 'lowpass' });
      tone({ type: 'sawtooth', f: 110, f1: 35, dur: 0.5, vol: 0.4, lp: 600, rev: 0.4 });
      metal(440, 0.15, 0.6, 0.5);
    },
    roll() { noise({ dur: 0.22, vol: 0.14, f: 500, f1: 180, ft: 'lowpass' }); },
    step() { if (!gate('step', 90)) return; noise({ dur: 0.05, vol: 0.05, f: 300, ft: 'lowpass' }); },
    heavyStep() { if (!gate('hstep', 120)) return; tone({ type: 'sine', f: 70, f1: 40, dur: 0.18, vol: 0.35 }); noise({ dur: 0.1, vol: 0.12, f: 200, ft: 'lowpass' }); },
    jump() { noise({ dur: 0.1, vol: 0.08, f: 600, f1: 1200 }); },
    land() { noise({ dur: 0.08, vol: 0.12, f: 250, ft: 'lowpass' }); },
    heal() {
      [0, 4, 7, 12].forEach((n, i) => tone({ type: 'triangle', f: 523 * Math.pow(2, n / 12), dur: 0.6, vol: 0.08, t: ac && ac.currentTime + i * 0.07, rev: 0.6 }));
      noise({ dur: 0.4, vol: 0.06, f: 2000, f1: 5000 });
    },
    drink() { noise({ dur: 0.3, vol: 0.08, f: 400, f1: 250, q: 4 }); },
    roar(p = 1) {
      tone({ type: 'sawtooth', f: 110 * p, f1: 40 * p, dur: 1.6, vol: 0.4, lp: 700, a: 0.1, rev: 0.5 });
      tone({ type: 'square', f: 82 * p, f1: 36 * p, dur: 1.4, vol: 0.2, lp: 400, a: 0.12 });
      noise({ dur: 1.4, vol: 0.4, f: 500, f1: 150, ft: 'lowpass', a: 0.1, rev: 0.4 });
    },
    howl() {
      tone({ type: 'triangle', f: 300, f1: 700, slide: 0.5, dur: 1.6, vol: 0.25, a: 0.2, rev: 0.8 });
      tone({ type: 'sawtooth', f: 302, f1: 690, slide: 0.5, dur: 1.5, vol: 0.08, lp: 1500, a: 0.2, rev: 0.6 });
    },
    boom(s = 1) {
      if (!gate('boom', 50)) return;
      tone({ type: 'sine', f: 90, f1: 28, dur: 0.6 * s, vol: 0.6 });
      noise({ dur: 0.5 * s, vol: 0.45, f: 900, f1: 60, ft: 'lowpass', rev: 0.3 });
    },
    fire() { if (!gate('fire', 60)) return; noise({ dur: 0.45, vol: 0.22, f: 700, f1: 300, q: 0.6 }); },
    magic() { if (!gate('magic', 50)) return; tone({ type: 'sine', f: 500, f1: 1100, dur: 0.3, vol: 0.12, rev: 0.4 }); tone({ type: 'triangle', f: 760, f1: 380, dur: 0.25, vol: 0.06 }); },
    curse() { if (!gate('curse', 50)) return; tone({ type: 'sawtooth', f: 220, f1: 110, dur: 0.4, vol: 0.12, lp: 1200, rev: 0.4 }); tone({ type: 'sine', f: 233, f1: 116, dur: 0.4, vol: 0.1 }); },
    shatter() { noise({ dur: 0.3, vol: 0.3, f: 4000, f1: 1500, ft: 'highpass' }); [1, 1.5, 2.1].forEach(p => tone({ type: 'sine', f: 1800 * p, dur: 0.3, vol: 0.05 })); },
    ice() { if (!gate('ice', 60)) return; noise({ dur: 0.25, vol: 0.2, f: 3000, f1: 6000, ft: 'highpass' }); tone({ type: 'sine', f: 2400, f1: 1800, dur: 0.2, vol: 0.05 }); },
    bell(f = 196, vol = 0.45) {
      [0.5, 1, 1.19, 1.5, 2, 2.5, 2.66, 3.01].forEach((p, i) =>
        tone({ type: 'sine', f: f * p, dur: 3.5 / (1 + i * 0.35), vol: vol / (1 + i * 0.7), rev: 0.7 }));
    },
    thunder() {
      noise({ dur: 0.15, vol: 0.5, f: 3000, ft: 'highpass' });
      noise({ dur: 2.2, vol: 0.5, f: 400, f1: 60, ft: 'lowpass', a: 0.02, rev: 0.6 });
    },
    whoosh() { noise({ dur: 0.35, vol: 0.18, f: 300, f1: 1600, q: 1.5 }); },
    flap() { if (!gate('flap', 150)) return; noise({ dur: 0.18, vol: 0.12, f: 260, f1: 120, ft: 'lowpass' }); },
    death() {
      tone({ type: 'sine', f: 98, dur: 4, vol: 0.4, rev: 0.8 });
      tone({ type: 'sine', f: 146.8, dur: 3.5, vol: 0.2, rev: 0.8 });
      tone({ type: 'sawtooth', f: 49, dur: 3, vol: 0.12, lp: 300, a: 0.3 });
    },
    victory() {
      [[0, 7, 12, 16], [5, 12, 17, 21], [7, 14, 19, 23], [0, 12, 19, 24]].forEach((ch, k) =>
        ch.forEach(n => tone({ type: 'triangle', f: 196 * Math.pow(2, n / 12), dur: 1.6, vol: 0.07, a: 0.08, t: ac && ac.currentTime + k * 0.5, rev: 0.7 })));
    },
    ember() { if (!gate('ember', 80)) return; tone({ type: 'sine', f: 1200, f1: 1800, dur: 0.15, vol: 0.06, rev: 0.4 }); },
    ui() { if (!gate('ui', 40)) return; tone({ type: 'square', f: 520, dur: 0.05, vol: 0.05, lp: 2400 }); },
    ok() { tone({ type: 'square', f: 660, dur: 0.08, vol: 0.06, lp: 2400 }); tone({ type: 'square', f: 990, dur: 0.12, vol: 0.05, lp: 2400, t: ac && ac.currentTime + 0.06 }); },
    no() { tone({ type: 'square', f: 200, f1: 140, dur: 0.15, vol: 0.07, lp: 1200 }); },
    level() { [0, 4, 7].forEach((n, i) => tone({ type: 'triangle', f: 392 * Math.pow(2, n / 12), dur: 0.5, vol: 0.09, t: ac && ac.currentTime + i * 0.06, rev: 0.5 })); },
    glint() { tone({ type: 'sine', f: 2200, f1: 3300, dur: 0.25, vol: 0.06, rev: 0.5 }); },
  };

  // ───────── 음악 ─────────
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  // prog: 마디마다 화음(근음 기준 반음), drums: [1페이즈, 2페이즈] 패턴 (k=큰북, s=작은북, h=쇳소리)
  const TRACKS = {
    title: { bpm: 56, root: 45, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], choir: true, bell: true, drums: [] },
    hub:   { bpm: 50, root: 47, prog: [[0, 3, 7], [-3, 0, 4], [-5, -2, 2], [-7, -3, 0]], bell: true, soft: true, drums: [] },
    dummy: { bpm: 70, root: 43, prog: [[0, 3, 7], [5, 8, 12]], soft: true, drums: ['k.......k.......'] },
    warden: { bpm: 84, root: 38, prog: [[0, 3, 7], [1, 5, 8], [-2, 2, 5], [0, 3, 7]], choir: true,
      bass: 'x..x..x.x..x....', drums: ['k...s...k.k.s...', 'k.k.s.k.k.kks.kh'], arp: [0, 1, 2, 1] },
    witch: { bpm: 76, root: 41, prog: [[0, 3, 6], [-1, 3, 6], [0, 3, 6], [1, 4, 8]], choir: true,
      bass: 'x.....x...x.....', drums: ['k.....h.k...h...', 'k..hs.h.k.khs.hh'], arp: [0, 2, 1, 2, 0, 2, 1, 3] },
    beast: { bpm: 100, root: 40, prog: [[0, 3, 7], [0, 3, 8], [-2, 3, 7], [-4, 0, 3]],
      bass: 'x.xx..x.x.xx..x.', drums: ['k..k..s.k..k..s.', 'kkhks.hkkkhks.ss'], arp: [0, 1, 2, 3] },
    bell: { bpm: 72, root: 43, prog: [[0, 4, 7], [1, 4, 8], [-2, 2, 5], [-1, 2, 6]], choir: true, bell: true,
      bass: 'x.......x...x...', drums: ['k.......s.......', 'k...s.k.k.s.k.ss'], arp: [0, 2, 1, 2] },
    king: { bpm: 90, root: 38, prog: [[0, 3, 7], [-4, 0, 3], [-7, -3, 0], [-5, -1, 2], [0, 3, 7], [-4, 0, 3], [1, 5, 8], [-1, 2, 7]], choir: true,
      bass: 'x..x..x.x..x.xx.', drums: ['k...s...k.k.s..s', 'kk.ks.kkk.kks.ss'], arp: [0, 1, 2, 1, 3, 2, 1, 2] },
  };
  const Music = {
    cur: null, phase: 1, _pending: null,
    timer: null, step: 0, nextT: 0, gain: null,
    play(id) {
      if (!ac) { this._pending = id; return; }
      if (this.cur === id) return;
      this.stop();
      this.cur = id; this.phase = 1; this.step = 0;
      this.gain = ac.createGain();
      this.gain.gain.setValueAtTime(0.0001, ac.currentTime);
      this.gain.gain.linearRampToValueAtTime(1, ac.currentTime + 2);
      this.gain.connect(musBus);
      this.nextT = ac.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 25);
    },
    stop(fade = 1.2) {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      if (this.gain && ac) {
        const g = this.gain;
        g.gain.cancelScheduledValues(ac.currentTime);
        g.gain.setValueAtTime(g.gain.value, ac.currentTime);
        g.gain.linearRampToValueAtTime(0.0001, ac.currentTime + fade);
        setTimeout(() => g.disconnect(), fade * 1000 + 200);
      }
      this.gain = null; this.cur = null; this._pending = null;
    },
    setPhase(p) { this.phase = p; },
    tick() {
      const tr = TRACKS[this.cur];
      if (!tr || !ac) return;
      const sd = 60 / tr.bpm / 4;
      while (this.nextT < ac.currentTime + 0.15) {
        this.schedule(tr, this.step, this.nextT, sd);
        this.nextT += sd; this.step++;
      }
    },
    schedule(tr, s, t, sd) {
      const g = this.gain; if (!g) return;
      const bar = Math.floor(s / 16) % tr.prog.length, st = s % 16;
      const ch = tr.prog[bar], root = tr.root, p2 = this.phase >= 2;
      const barDur = sd * 16;
      if (st === 0) {
        // 현악 깔개 (톱니파 두 개를 살짝 어긋나게)
        ch.forEach(n => {
          [-7, 7].forEach(dt => tone({ type: 'sawtooth', f: midi(root + 12 + n), detune: dt, dur: barDur * 1.05, vol: tr.soft ? 0.025 : 0.03, a: barDur * 0.3, lp: tr.soft ? 700 : (p2 ? 1600 : 1000), bus: g, t, rev: 0.5 }));
        });
        if (tr.choir) this.choir(midi(root + 24 + ch[1]), t, barDur, g);
        if (tr.choir && p2) this.choir(midi(root + 24 + ch[2]), t, barDur, g);
        if (!tr.bass) tone({ type: 'sine', f: midi(root + ch[0]), dur: barDur, vol: 0.12, a: 0.3, bus: g, t });
      }
      if (tr.bass && tr.bass[st] === 'x') {
        tone({ type: 'triangle', f: midi(root + ch[0]), dur: sd * 2.5, vol: 0.2, bus: g, t });
        if (p2) tone({ type: 'sawtooth', f: midi(root + ch[0]), dur: sd * 2, vol: 0.06, lp: 500, bus: g, t });
      }
      const dr = tr.drums[p2 ? Math.min(1, tr.drums.length - 1) : 0];
      if (dr) {
        const c = dr[st];
        if (c === 'k') { tone({ type: 'sine', f: 75, f1: 42, dur: 0.5, vol: 0.38, bus: g, t }); noise({ dur: 0.1, vol: 0.1, f: 200, ft: 'lowpass', bus: g, t }); }
        if (c === 's') { noise({ dur: 0.18, vol: 0.16, f: 900, q: 0.7, bus: g, t, rev: 0.3 }); tone({ type: 'triangle', f: 180, f1: 120, dur: 0.12, vol: 0.12, bus: g, t }); }
        if (c === 'h') noise({ dur: 0.04, vol: 0.05, f: 7000, ft: 'highpass', bus: g, t });
      }
      if (tr.arp && (p2 || tr.bpm > 95) && st % 2 === 0) {
        const n = ch[tr.arp[(st / 2) % tr.arp.length] % ch.length] + (tr.arp[(st / 2) % tr.arp.length] >= ch.length ? 12 : 0);
        tone({ type: 'triangle', f: midi(root + 24 + n), dur: sd * 1.8, vol: 0.05, bus: g, t, rev: 0.3 });
      }
      if (tr.bell && st === 0 && bar % 2 === 0) {
        [1, 2.4, 3].forEach((pp, i) => tone({ type: 'sine', f: midi(root + 36 + ch[0]) * pp, dur: 3 / (1 + i), vol: 0.035 / (1 + i), bus: g, t, rev: 0.8 }));
      }
    },
    choir(f, t, dur, g) {
      // 사람 목소리 비슷한 "아—" (톱니파에 모음 필터 두 개)
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lfo = ac.createOscillator(); lfo.frequency.value = 5; const lg = ac.createGain(); lg.gain.value = 4;
      lfo.connect(lg); lg.connect(o.frequency);
      const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 700; f1.Q.value = 6;
      const f2 = ac.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 8;
      const v = ac.createGain();
      v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.09, t + dur * 0.35);
      v.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
      o.connect(f1); o.connect(f2); f1.connect(v); f2.connect(v);
      v.connect(g);
      const rg = ac.createGain(); rg.gain.value = 0.6; v.connect(rg); rg.connect(revIn);
      o.start(t); lfo.start(t); o.stop(t + dur * 1.1); lfo.stop(t + dur * 1.1);
    },
  };

  return Object.assign(S, {
    unlock, applyVolume, Music,
    toggleMute() { muted = !muted; applyVolume(); return muted; },
    get muted() { return muted; },
  });
})();
const Music = Snd.Music;
