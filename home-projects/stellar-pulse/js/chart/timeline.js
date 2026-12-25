// 연출 타임라인: 속도 변화(소프란), 화면 기울기·휘어짐·뒤집기, 경고 문구
// 모든 값은 '곡 시간 t(초)' 의 함수예요.
SP.timeline = (() => {
  function build(comp, diffIdx, world) {
    // 1 normal · 2 hard · 3 stellar. 제 1 세계선은 한 단계씩 순하게 (뒤집기·어둠 없음)
    const soft = world === 1;
    const lv = soft ? Math.max(1, diffIdx) : diffIdx + 1;
    const spb = comp.spb;
    const barT = (sec, bar) => sec.t0 + bar * 4 * spb;
    const speeds = [{ t: -100, mult: 1 }];
    const flips = [];
    const warns = [];
    const secFx = [];
    // 구간 기믹: 화면 오류(색 반전), 좌우 거울, 정전
    const gims = { error: [], mirror: [], blackout: [] };
    const GIM_MIN = { error: 1, mirror: 2, blackout: 2 };

    comp.sections.forEach((sec) => {
      const fx = sec.fx || {};
      (fx.speed || []).forEach(([bar, mult, min]) => {
        if (lv < (min || 1)) return;
        // NORMAL 은 속도 변화를 절반만
        const m = lv === 1 || soft ? 1 + (mult - 1) * 0.5 : mult;
        speeds.push({ t: barT(sec, bar), mult: m });
      });
      if (lv >= 3) (fx.flip || []).forEach(([bar, len]) => flips.push({ t0: barT(sec, bar), t1: barT(sec, bar + len) }));
      for (const k in gims) {
        if (lv < GIM_MIN[k]) continue;
        (fx[k] || []).forEach(([bar, len]) => {
          const end = barT(sec, bar + len);
          let t0 = barT(sec, bar);
          // NORMAL 의 화면 오류는 빌드업 마지막 2박만, HARD 의 거울·정전은 절반 길이(앞부분)만
          if (k === 'error' && lv === 1) t0 = Math.max(t0, end - 2 * spb);
          const t1 = lv === 2 && k !== 'error' ? t0 + Math.max(2, len / 2) * 4 * spb : end;
          gims[k].push({ t0, t1 });
        });
      }
      secFx.push({
        t0: sec.t0, t1: sec.t1,
        roll: (fx.roll || 0) * (lv === 1 ? 0.4 : lv === 2 ? 0.8 : 1) * (soft ? 0.6 : 1),
        bend: (fx.bend || [0, 0]).map((v) => v * (lv === 1 ? 0.5 : lv === 2 ? 0.85 : 1)),
        spin: lv >= 2 && fx.spin ? fx.spin * 4 * spb : 0,
        dark: lv >= 3 && !!fx.dark,
        wave: lv >= 2 && fx.wave ? fx.wave * (lv === 2 ? 0.6 : 1) : 0,
        type: sec.type,
      });
    });
    speeds.sort((a, b) => a.t - b.t);
    // 누적 거리
    let pos = 0;
    for (let i = 0; i < speeds.length; i++) {
      if (i > 0) pos += (speeds[i].t - speeds[i - 1].t) * speeds[i - 1].mult;
      speeds[i].pos = pos;
    }
    for (let i = 1; i < speeds.length; i++) {
      const d = speeds[i].mult - speeds[i - 1].mult;
      if (Math.abs(d) >= 0.2) warns.push({ t: speeds[i].t - 2 * spb, text: (d > 0 ? '▲ SPEED ×' : '▼ SPEED ×') + speeds[i].mult.toFixed(2), kind: d > 0 ? 'up' : 'down' });
    }
    flips.forEach((f) => warns.push({ t: f.t0 - 2 * spb, text: '⟲ FLIP', kind: 'flip' }));
    secFx.forEach((s) => { if (s.spin) warns.push({ t: s.t0 - 2 * spb, text: '◎ SPIN', kind: 'spin' }); });
    secFx.forEach((s, i) => { if (s.wave && !(secFx[i - 1] && secFx[i - 1].wave)) warns.push({ t: s.t0 - 2 * spb, text: '∿ WAVE', kind: 'wave' }); });
    gims.mirror.forEach((g) => warns.push({ t: g.t0 - 2 * spb, text: '⇋ MIRROR', kind: 'mirror' }));
    gims.blackout.forEach((g) => warns.push({ t: g.t0 - 2 * spb, text: '◐ BLACKOUT', kind: 'blackout' }));
    // 화면 오류는 경고 없이 갑자기 와요 (그래서 '오류')
    const gimmickCount = warns.length + gims.error.length;
    // 뒤집히는 순간(시작·끝)마다 음악이 1박 동안 셧다운 → 다음 박에 재부팅. 그 1박은 노트를 비워요.
    const shuts = [];
    flips.forEach((f) => { shuts.push(f.t0); shuts.push(f.t1); });
    const quiet = shuts.map((e) => ({ t0: e - spb, t1: e }));
    // 음악 효과 목록 (engine.js 가 곡 시간에 맞춰 예약해요)
    const audioFx = [];
    shuts.forEach((e) => audioFx.push({ kind: 'shut', t0: e - spb, t1: e }));
    for (const k in gims) gims[k].forEach((g) => audioFx.push({ kind: k, t0: g.t0, t1: g.t1 }));
    secFx.forEach((s) => { if (s.wave) audioFx.push({ kind: 'wave', t0: s.t0, t1: s.t1, amt: s.wave }); });
    warns.sort((a, b) => a.t - b.t);

    function seg(t) {
      let i = SP.util.lastLE(speeds, t, 't');
      return speeds[Math.max(0, i)];
    }
    const posAt = (t) => { const s = seg(t); return s.pos + (t - s.t) * s.mult; };
    const speedAt = (t) => seg(t).mult;
    function fxAt(t) {
      for (const s of secFx) if (t >= s.t0 && t < s.t1) return s;
      return secFx[secFx.length - 1];
    }
    // 화면 상태 (world 가 이 값을 부드럽게 따라가요)
    function view(t) {
      const s = fxAt(t);
      const beat = t / spb;
      const roll = s.roll * Math.sin(beat * Math.PI / 4) * Math.PI / 180;
      const ph = Math.sin(beat * Math.PI / 16);
      const bendX = s.bend[0] * ph;
      const bendY = s.bend[1] * Math.cos(beat * Math.PI / 16);
      // 화면이 꺼진 사이(재부팅 직전)에 미리 뒤집어 둬요
      const tf = t + 0.35 * spb;
      let flip = 0;
      for (const f of flips) if (tf >= f.t0 && tf < f.t1) flip = 1;
      let shut = 0;
      for (const q of quiet) if (t >= q.t0 && t < q.t1) shut = Math.min(1, (t - q.t0) / (0.6 * spb));
      let spin = 0;
      if (s.spin && t >= s.t0) spin = Math.min(1, (t - s.t0) / s.spin) * Math.PI * 2;
      const inG = (k) => { for (const g of gims[k]) if (t >= g.t0 && t < g.t1) return 1; return 0; };
      return { roll, bendX, bendY, flip, spin, dark: s.dark, type: s.type, wave: s.wave, error: inG('error'), mirror: inG('mirror'), blackout: inG('blackout'), beat, shut };
    }
    return { speeds, posAt, speedAt, view, warns, flips, secFx, gims, gimmickCount, quiet, audioFx, spb };
  }
  return { build };
})();
