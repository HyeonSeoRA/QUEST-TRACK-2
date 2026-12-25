// 음악 합성기 (순수 자바스크립트 DSP)
// 작곡된 이벤트를 받아 파형을 직접 계산해서 스테레오 소리 배열을 만들어요.
// Web Audio 노드를 수천 개 만드는 것보다 훨씬 빠르고, 매번 똑같은 소리가 나와요.
SP.synth = (() => {
  const SR = 44100;
  const TAU = Math.PI * 2;
  const { freq } = SP.theory;

  // ---------- 기본 부품 ----------
  // 미리 만든 잡음 (씨앗 고정)
  const NOISE = (() => {
    const r = SP.util.rng('noise');
    const a = new Float32Array(SR * 4);
    for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1;
    return a;
  })();
  const NL = NOISE.length;

  // 계단 현상을 줄인 톱니파/사각파 (polyBLEP)
  function blep(t, dt) {
    if (t < dt) { t /= dt; return t + t - t * t - 1; }
    if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
    return 0;
  }
  // 상태 변수 필터 (TPT SVF). mode 0 저역, 1 대역, 2 고역
  function SVF() { return { ic1: 0, ic2: 0, a1: 0, a2: 0, a3: 0, k: 1 }; }
  function svfSet(f, fc, q) {
    const g = Math.tan(Math.PI * Math.min(fc, SR * 0.45) / SR);
    f.k = 1 / q;
    f.a1 = 1 / (1 + g * (g + f.k));
    f.a2 = g * f.a1;
    f.a3 = g * f.a2;
  }
  function svf(f, x, mode) {
    const v3 = x - f.ic2;
    const v1 = f.a1 * f.ic1 + f.a2 * v3;
    const v2 = f.ic2 + f.a2 * f.ic1 + f.a3 * v3;
    f.ic1 = 2 * v1 - f.ic1;
    f.ic2 = 2 * v2 - f.ic2;
    return mode === 0 ? v2 : mode === 1 ? v1 : x - f.k * v1 - v2;
  }

  // 빠른 tanh 근사 (부드러운 포화)
  const sat = (x) => (x > 3 ? 1 : x < -3 ? -1 : (x * (27 + x * x)) / (27 + 9 * x * x));

  // 작업용 임시 배열
  let tmp = new Float32Array(SR * 20);
  const need = (n) => { if (tmp.length < n) tmp = new Float32Array(n); tmp.fill(0, 0, n); return tmp; };

  // ---------- 악기 ----------
  // 각 함수는 tmp 에 소리를 쓰고 샘플 개수를 돌려줘요.
  const I = {};
  I.kick = (d, m, v, style) => {
    const hard = style === 'hard';
    const n = Math.floor(SR * (hard ? 0.5 : 0.42));
    const b = need(n);
    const f0 = hard ? 220 : 170, f1 = hard ? 50 : 45, tau = hard ? 0.034 : 0.028, dec = hard ? 0.2 : 0.15;
    let ph = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += (f1 + (f0 - f1) * Math.exp(-t / tau)) / SR;
      let s = Math.sin(TAU * ph);
      if (hard) s = sat(s * 3.2) * 0.85;
      const amp = Math.min(1, t / 0.0015) * Math.exp(-t / dec);
      const nz = NOISE[i % NL];
      const click = (nz - prev) * 0.25 * Math.exp(-t / 0.004);
      prev = nz;
      b[i] = (s * amp + click) * v;
    }
    return n;
  };
  I.snare = (d, m, v) => {
    const n = Math.floor(SR * 0.32);
    const b = need(n);
    const bp = SVF(); svfSet(bp, 2400, 0.7);
    const hp = SVF(); svfSet(hp, 900, 0.7);
    let ph = 0;
    const off = Math.floor(v * 9973) % NL;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const nz = svf(hp, svf(bp, NOISE[(i + off) % NL], 1), 2);
      ph += (170 + 70 * Math.exp(-t / 0.03)) / SR;
      const tone = (Math.abs((ph % 1) * 4 - 2) - 1) * 0.5 * Math.exp(-t / 0.035);
      b[i] = (nz * 1.4 * Math.exp(-t / 0.055) + tone) * v * Math.min(1, t / 0.001);
    }
    return n;
  };
  I.hat = (d, m, v, style, open) => {
    const n = Math.floor(SR * (open ? 0.35 : 0.07));
    const b = need(n);
    const hp = SVF(); svfSet(hp, 7800, 0.8);
    const off = (Math.floor(v * 7919) * 31) % NL;
    const dec = open ? 0.08 : 0.012;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      b[i] = svf(hp, NOISE[(i + off) % NL], 2) * Math.exp(-t / dec) * v * 0.9;
    }
    return n;
  };
  I.ohat = (d, m, v, style) => I.hat(d, m, v, style, true);
  I.crash = (d, m, v) => {
    const n = Math.floor(SR * 2.2);
    const b = need(n);
    const hp = SVF(); svfSet(hp, 4500, 0.6);
    const bp = SVF(); svfSet(bp, 6800, 2.5);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const x = NOISE[(i * 3) % NL];
      b[i] = (svf(hp, x, 2) * 0.7 + svf(bp, x, 1) * 0.6) * Math.exp(-t / 0.55) * v * 0.55;
    }
    return n;
  };
  I.impact = (d, m, v) => {
    const n = Math.floor(SR * 1.6);
    const b = need(n);
    const lp = SVF(); svfSet(lp, 400, 0.7);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += (32 + 60 * Math.exp(-t / 0.25)) / SR;
      b[i] = (Math.sin(TAU * ph) * Math.exp(-t / 0.45) + svf(lp, NOISE[i % NL], 0) * 1.2 * Math.exp(-t / 0.15)) * v * 0.9;
    }
    return n;
  };
  I.riser = (d, m, v) => {
    const n = Math.floor(SR * d);
    const b = need(n);
    const bp = SVF();
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) svfSet(bp, 300 * Math.pow(30, i / n), 2.2);
      const p = i / n;
      b[i] = svf(bp, NOISE[i % NL], 1) * p * p * 0.7 * v;
    }
    return n;
  };
  I.bass = (d, m, v, style) => {
    const rel = 0.06;
    const n = Math.floor(SR * (d + rel));
    const b = need(n);
    const f = freq(m);
    const dt = f / SR;
    const lp = SVF();
    const dnb = style === 'dnb';
    const peak = dnb ? 1100 : 2400, low = dnb ? 280 : 190, q = dnb ? 3.5 : 5;
    const det = dnb ? 1.012 : 1.004;
    let p1 = 0, p2 = 0.3, p3 = 0;
    const dEnd = Math.floor(SR * d);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if ((i & 15) === 0) svfSet(lp, low + (peak - low) * Math.exp(-t / 0.07) + (dnb ? 220 * Math.sin(t * 9) : 0), q);
      p1 += dt; if (p1 >= 1) p1 -= 1;
      p2 += dt * det; if (p2 >= 1) p2 -= 1;
      p3 += dt * 0.5; if (p3 >= 1) p3 -= 1;
      const s1 = 2 * p1 - 1 - blep(p1, dt);
      const s2 = dnb ? 2 * p2 - 1 - blep(p2, dt * det) : (p2 < 0.5 ? 1 : -1) + blep(p2, dt) - blep((p2 + 0.5) % 1, dt);
      let x = svf(lp, (s1 + s2) * 0.5, 0) + Math.sin(TAU * p3) * 0.6;
      let amp = Math.min(1, t / 0.004) * (0.8 + 0.2 * Math.exp(-t / 0.08));
      if (i > dEnd) amp *= Math.max(0, 1 - (i - dEnd) / (SR * rel));
      b[i] = sat(x * 1.3) * amp * v * 0.55;
    }
    return n;
  };
  const LEAD_DET = [0.991, 0.997, 1.003, 1.009];
  I.lead = (d, m, v) => {
    const rel = 0.12;
    const n = Math.floor(SR * (d + rel));
    const b = need(n);
    const f = freq(m);
    const lp = SVF();
    const ph = [0.1, 0.4, 0.7, 0.25, 0];
    const dEnd = Math.floor(SR * d);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if ((i & 15) === 0) svfSet(lp, 2400 + 5200 * Math.exp(-t / 0.09), 1.1);
      const vib = 1 + (t > 0.18 ? 0.004 * Math.sin(TAU * 5.5 * t) * Math.min(1, (t - 0.18) * 4) : 0);
      let s = 0;
      for (let k = 0; k < 4; k++) {
        const dt = (f * LEAD_DET[k] * vib) / SR;
        let p = ph[k] + dt; if (p >= 1) p -= 1; ph[k] = p;
        s += 2 * p - 1 - blep(p, dt);
      }
      const dq = (f * 2 * vib) / SR;
      let q = ph[4] + dq; if (q >= 1) q -= 1; ph[4] = q;
      s += ((q < 0.5 ? 1 : -1) + blep(q, dq) - blep((q + 0.5) % 1, dq)) * 0.35;
      let amp = Math.min(1, t / 0.006) * (0.75 + 0.25 * Math.exp(-t / 0.15));
      if (i > dEnd) amp *= Math.max(0, 1 - (i - dEnd) / (SR * rel));
      b[i] = svf(lp, s * 0.22, 0) * amp * v;
    }
    return n;
  };
  I.arp = (d, m, v) => {
    const len = Math.max(0.09, d) + 0.12;
    const n = Math.floor(SR * len);
    const b = need(n);
    const f = freq(m), dt = f / SR;
    const lp = SVF();
    let p = 0;
    const dec = Math.max(0.06, d * 0.7);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if ((i & 15) === 0) svfSet(lp, 450 + 5000 * Math.exp(-t / 0.035), 3.5);
      p += dt; if (p >= 1) p -= 1;
      const s = (p < 0.5 ? 1 : -1) + blep(p, dt) - blep((p + 0.5) % 1, dt);
      b[i] = svf(lp, s, 0) * Math.min(1, t / 0.002) * Math.exp(-t / dec) * v * 0.3;
    }
    return n;
  };
  I.pad = (d, m, v) => {
    const rel = 0.45;
    const n = Math.floor(SR * (d + rel));
    const b = need(n);
    const f = freq(m);
    let p1 = 0, p2 = 0.5;
    const d1 = (f * 0.996) / SR, d2 = (f * 1.004) / SR;
    let lp = 0;
    const a = 1 - Math.exp(-TAU * 1400 / SR);
    const att = Math.min(0.6, d * 0.3);
    const dEnd = Math.floor(SR * d);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      p1 += d1; if (p1 >= 1) p1 -= 1;
      p2 += d2; if (p2 >= 1) p2 -= 1;
      const s = (2 * p1 - 1 - blep(p1, d1)) + (2 * p2 - 1 - blep(p2, d2));
      lp += a * (s - lp);
      let amp = Math.min(1, t / att);
      if (i > dEnd) amp *= Math.max(0, 1 - (i - dEnd) / (SR * rel));
      b[i] = lp * amp * v * 0.16;
    }
    return n;
  };

  // 악기별 믹서 설정: 음량, 좌우, 잔향·딜레이 보내기, 사이드체인 여부
  const MIX = {
    kick:   { g: 1.0,  pan: 0,    rev: 0,    dly: 0,    duck: false },
    snare:  { g: 0.62, pan: 0,    rev: 0.22, dly: 0,    duck: false },
    hat:    { g: 0.33, pan: 0.25, rev: 0,    dly: 0,    duck: false },
    ohat:   { g: 0.36, pan: -0.2, rev: 0.08, dly: 0,    duck: false },
    crash:  { g: 0.5,  pan: 0,    rev: 0.25, dly: 0,    duck: false },
    impact: { g: 0.9,  pan: 0,    rev: 0.3,  dly: 0,    duck: false },
    riser:  { g: 0.4,  pan: 0,    rev: 0.3,  dly: 0,    duck: true },
    bass:   { g: 0.85, pan: 0,    rev: 0,    dly: 0,    duck: true },
    lead:   { g: 0.62, pan: 0,    rev: 0.3,  dly: 0.35, duck: true },
    arp:    { g: 0.5,  pan: 0.45, rev: 0.22, dly: 0,    duck: true },
    pad:    { g: 0.55, pan: 0,    rev: 0.5,  dly: 0,    duck: true },
  };

  // 화면이 멈추지 않게 잠깐 양보 (setTimeout 은 백그라운드에서 느려져서 MessageChannel 사용)
  const chan = new MessageChannel();
  const waiters = [];
  chan.port1.onmessage = () => { const f = waiters.shift(); if (f) f(); };
  const yieldUI = () => new Promise((r) => { waiters.push(r); chan.port2.postMessage(0); });

  // ---------- 곡 전체 렌더링 ----------
  async function render(comp, onProgress) {
    const spb = comp.spb;
    const len = Math.ceil(comp.duration * SR);
    const DL = new Float32Array(len), DR = new Float32Array(len);   // 드럼
    const ML = new Float32Array(len), MR = new Float32Array(len);   // 음악(사이드체인)
    const REV = new Float32Array(len), DLY = new Float32Array(len); // 보내기
    const style = comp.song.style;
    const evs = comp.events;
    let lastYield = performance.now();

    for (let ei = 0; ei < evs.length; ei++) {
      const e = evs[ei];
      const mix = MIX[e.inst];
      if (!mix || !I[e.inst]) continue;
      const n = I[e.inst](e.d * spb, e.m, e.v, style);
      const start = Math.floor(e.b * spb * SR);
      let pan = mix.pan;
      if (e.inst === 'arp') pan = ((e.s / (e.d >= 0.4 ? 2 : 1)) % 2 ? 1 : -1) * mix.pan;
      const gl = mix.g * Math.cos((pan + 1) * Math.PI / 4) * 1.414;
      const gr = mix.g * Math.sin((pan + 1) * Math.PI / 4) * 1.414;
      const L = mix.duck ? ML : DL, R = mix.duck ? MR : DR;
      const end = Math.min(n, len - start);
      const b = tmp;
      for (let i = 0; i < end; i++) {
        const x = b[i];
        L[start + i] += x * gl;
        R[start + i] += x * gr;
      }
      if (mix.rev) { const g = mix.rev * mix.g; for (let i = 0; i < end; i++) REV[start + i] += b[i] * g; }
      if (mix.dly) { const g = mix.dly * mix.g; for (let i = 0; i < end; i++) DLY[start + i] += b[i] * g; }
      if (performance.now() - lastYield > 45) {
        if (onProgress) onProgress(0.85 * ei / evs.length);
        await yieldUI();
        lastYield = performance.now();
      }
    }

    // 사이드체인: 킥마다 음악 소리를 잠깐 줄여 '펌핑'
    const duck = new Float32Array(len).fill(1);
    for (const e of evs) {
      if (e.inst !== 'kick') continue;
      const s = Math.floor(e.b * spb * SR);
      const n = Math.min(len - s, Math.floor(SR * spb));
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const g = t < 0.006 ? 1 - 0.68 * (t / 0.006) : 1 - 0.68 * Math.exp(-(t - 0.006) / (spb * 0.2));
        if (g < duck[s + i]) duck[s + i] = g;
      }
    }
    if (onProgress) onProgress(0.88);
    await yieldUI();

    // 딜레이 (점8분, 좌우 번갈아)
    const dT = Math.floor(spb * 0.75 * SR);
    const dlL = new Float32Array(len), dlR = new Float32Array(len);
    {
      let lpL = 0, lpR = 0;
      for (let i = dT; i < len; i++) {
        const inL = DLY[i - dT] + dlR[i - dT] * 0.42;
        const inR = dlL[i - dT] * 0.42;
        lpL += 0.35 * (inL - lpL);
        lpR += 0.35 * (inR - lpR);
        dlL[i] = lpL; dlR[i] = lpR;
      }
    }
    // 잔향: 지연선 4개 피드백 네트워크
    const RL = new Float32Array(len), RR = new Float32Array(len);
    {
      const sizes = [1687, 1931, 2203, 2459].map((x) => Math.floor(x * 1.35));
      const lines = sizes.map((s) => new Float32Array(s));
      const idx = [0, 0, 0, 0];
      const lp = [0, 0, 0, 0];
      const fb = 0.84, damp = 0.42;
      const pre = Math.floor(0.018 * SR);
      let hp = 0;
      for (let i = 0; i < len; i++) {
        const raw = i >= pre ? REV[i - pre] : 0;
        hp += 0.03 * (raw - hp);
        const x = (raw - hp) * 0.35;
        const o0 = lines[0][idx[0]], o1 = lines[1][idx[1]], o2 = lines[2][idx[2]], o3 = lines[3][idx[3]];
        lp[0] += damp * (o0 - lp[0]); lp[1] += damp * (o1 - lp[1]); lp[2] += damp * (o2 - lp[2]); lp[3] += damp * (o3 - lp[3]);
        // 하다마드 섞기
        const a = lp[0] + lp[1], b2 = lp[0] - lp[1], c = lp[2] + lp[3], d = lp[2] - lp[3];
        const h0 = (a + c) * 0.5, h1 = (b2 + d) * 0.5, h2 = (a - c) * 0.5, h3 = (b2 - d) * 0.5;
        lines[0][idx[0]] = x + h0 * fb; lines[1][idx[1]] = x + h1 * fb;
        lines[2][idx[2]] = x + h2 * fb; lines[3][idx[3]] = x + h3 * fb;
        for (let k = 0; k < 4; k++) if (++idx[k] >= sizes[k]) idx[k] = 0;
        RL[i] = o0 + o2; RR[i] = o1 + o3;
      }
    }
    if (onProgress) onProgress(0.95);
    await yieldUI();

    // 최종 믹스 + 부드러운 압축
    const outL = new Float32Array(len), outR = new Float32Array(len);
    let env = 0, peak = 0;
    for (let i = 0; i < len; i++) {
      const g = duck[i];
      let l = DL[i] + (ML[i] + dlL[i] * 0.5) * g + RL[i] * 0.55;
      let r = DR[i] + (MR[i] + dlR[i] * 0.5) * g + RR[i] * 0.55;
      const lvl = Math.max(Math.abs(l), Math.abs(r));
      env = lvl > env ? env + 0.3 * (lvl - env) : env + 0.0002 * (lvl - env);
      const gr = env > 0.6 ? 0.6 / env + (1 - 0.6 / env) * 0.25 : 1;
      l = sat(l * gr * 1.1); r = sat(r * gr * 1.1);
      outL[i] = l; outR[i] = r;
      const a = Math.max(Math.abs(l), Math.abs(r));
      if (a > peak) peak = a;
    }
    const norm = peak > 0 ? 0.92 / peak : 1;
    for (let i = 0; i < len; i++) { outL[i] *= norm; outR[i] *= norm; }
    if (onProgress) onProgress(1);
    return { L: outL, R: outR, SR };
  }

  return { render, SR };
})();
