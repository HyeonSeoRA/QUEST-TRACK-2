// 채보 생성기: 작곡된 이벤트(킥·스네어·멜로디…)에서 노트를 뽑아 4줄에 배치해요.
// 난이도가 높을수록 더 많은 악기를 따라가고, 동시치기·연타·지뢰가 많아져요.
SP.chart = (() => {
  const CFG = [
    { // NORMAL
      leadGrid: 2, kick: 'beat', snare: true, roll: 4, hat: false,
      maxChord: 2, chordProb: 0.25, jackGap: 0.34, rowGapSteps: 2, rowGapSec: 0.2,
      holdMin: 1.5, mine: 0, nova: true,
    },
    { // HARD
      leadGrid: 1, kick: 'all', snare: true, roll: 2, hat: false,
      maxChord: 2, chordProb: 0.7, jackGap: 0.17, rowGapSteps: 1, rowGapSec: 0.1,
      holdMin: 1, mine: 0.1, nova: true,
    },
    { // STELLAR
      leadGrid: 1, kick: 'all', snare: true, roll: 0.5, hat: true,
      maxChord: 3, chordProb: 1, jackGap: 0.11, rowGapSteps: 0.5, rowGapSec: 0.06,
      holdMin: 0.75, mine: 0.24, nova: true,
    },
  ];

  function generate(comp, diffIdx) {
    const C = CFG[diffIdx];
    const spb = comp.spb;
    const r = SP.util.rng(comp.song.id + '#' + diffIdx);
    const rows = new Map();
    const row = (b) => {
      const k = Math.round(b * 8);
      if (!rows.has(k)) rows.set(k, { k, b: k / 8, t: (k / 8) * spb, items: [], nova: false });
      return rows.get(k);
    };
    const onGrid = (b, g) => Math.abs(b * 4 / g - Math.round(b * 4 / g)) < 0.01;

    for (const e of comp.events) {
      const inDrop = e.type === 'drop' || e.type === 'verse';
      switch (e.inst) {
        case 'lead':
          if (!onGrid(e.b, C.leadGrid)) break;
          row(e.b).items.push({ src: 'lead', pri: 4, m: e.m, d: e.d });
          break;
        case 'kick':
          if (C.kick === 'beat' && (!onGrid(e.b, 4) || !inDrop)) break;
          row(e.b).items.push({ src: 'kick', pri: 2 });
          break;
        case 'snare':
          if (e.roll) { if (!onGrid(e.b, C.roll)) break; row(e.b).items.push({ src: 'roll', pri: 3 }); break; }
          if (e.v < 0.5 && diffIdx < 2) break; // 약한 고스트 노트는 STELLAR 만
          if (e.fill && diffIdx === 0 && !onGrid(e.b, 2)) break;
          row(e.b).items.push({ src: e.fill ? 'roll' : 'snare', pri: 3 });
          break;
        case 'hat':
          if (C.hat && e.type === 'drop' && onGrid(e.b, 1) && !onGrid(e.b, 2)) row(e.b).items.push({ src: 'hat', pri: 1 });
          break;
        case 'crash':
          if (C.nova && (diffIdx > 0 || e.v >= 1)) row(e.b).nova = true;
          break;
      }
    }

    const sorted = Array.from(rows.values()).sort((a, b) => a.k - b.k);
    const notes = [];
    const lastT = [-9, -9, -9, -9];
    const holdEnd = [-9, -9, -9, -9];
    let lastRowT = -9, lastRowB = -9;
    let lastLead = { m: null, lane: 1 };
    let kAlt = 0, sAlt = 0, rollIdx = 0, hatIdx = 0;
    const ROLL_STREAM = diffIdx === 2 ? [0, 1, 2, 3, 2, 1] : [1, 2];
    const HAT_CYCLE = [3, 0, 2, 1];

    const free = (l, t, used) => !used.has(l) && t - lastT[l] >= C.jackGap && t >= holdEnd[l] + 0.06;
    function place(pref, t, used) {
      const order = [0, 1, 2, 3].sort((a, b) => Math.abs(a - pref) - Math.abs(b - pref) || (r() - 0.5));
      for (const l of order) if (free(l, t, used)) return l;
      return -1;
    }

    for (const rw of sorted) {
      let items = rw.items.slice().sort((a, b) => b.pri - a.pri);
      // 같은 악기가 한 줄에 여러 번 있으면 하나만
      const seen = new Set();
      items = items.filter((it) => (seen.has(it.src) ? false : (seen.add(it.src), true)));
      const tooClose = rw.t - lastRowT < C.rowGapSec || rw.b - lastRowB < C.rowGapSteps * 0.25 - 1e-6;
      if (tooClose) items = [];
      // 하이햇은 빈자리를 채울 때만
      if (items.length > 1) items = items.filter((it) => it.src !== 'hat');
      // 동시치기 개수
      let max = 1;
      if (items.length > 1 && r() < C.chordProb) max = Math.min(C.maxChord, items.length);
      if (diffIdx === 2 && items.length >= 2 && items[0].src === 'lead' && r() < 0.35) max = Math.min(3, items.length + 1);
      items = items.slice(0, max);
      if (diffIdx === 2 && max === 3 && items.length === 2) items.push({ src: 'kick', pri: 2 });

      const used = new Set();
      for (const it of items) {
        let pref;
        if (it.src === 'lead') {
          if (lastLead.m == null) pref = 1;
          else {
            const dm = it.m - lastLead.m;
            const step = dm === 0 ? 0 : Math.sign(dm) * (Math.abs(dm) >= 5 ? 2 : 1);
            pref = lastLead.lane + step;
            if (pref > 3) pref = Math.max(0, lastLead.lane - 1);
            if (pref < 0) pref = Math.min(3, lastLead.lane + 1);
          }
        } else if (it.src === 'kick') pref = [1, 2][kAlt++ % 2];
        else if (it.src === 'snare') pref = [3, 0][sAlt++ % 2];
        else if (it.src === 'roll') pref = ROLL_STREAM[rollIdx++ % ROLL_STREAM.length];
        else pref = HAT_CYCLE[hatIdx++ % 4];
        const lane = place(pref, rw.t, used);
        if (lane < 0) continue;
        used.add(lane);
        const n = { t: rw.t, b: rw.b, lane, type: 'tap' };
        if (it.src === 'lead') {
          lastLead = { m: it.m, lane };
          if (it.d >= C.holdMin && it.d * spb >= 0.3) {
            n.type = 'hold';
            n.end = rw.t + it.d * spb;
            n.endB = rw.b + it.d;
            holdEnd[lane] = n.end;
          }
        }
        lastT[lane] = rw.t;
        notes.push(n);
      }
      if (used.size) { lastRowT = rw.t; lastRowB = rw.b; }
      if (rw.nova) notes.push({ t: rw.t, b: rw.b, lane: -1, type: 'nova' });
    }

    // ----- 지뢰: 누르고 있으면 터져요 -----
    if (C.mine > 0) {
      const byLane = [[], [], [], []];
      notes.forEach((n) => { if (n.lane >= 0) byLane[n.lane].push(n); });
      const safe = (l, t) => byLane[l].every((n) => {
        const end = n.type === 'hold' ? n.end : n.t;
        return t < n.t - 0.2 || t > end + 0.2;
      });
      for (const sec of comp.sections) {
        if (sec.type !== 'drop' && !(diffIdx === 2 && sec.type === 'build')) continue;
        for (let b = sec.startBeat + 0.5; b < sec.startBeat + sec.bars * 4; b += 1) {
          if (r() > C.mine) continue;
          const t = b * spb;
          const lanes = [0, 1, 2, 3].filter((l) => safe(l, t));
          if (!lanes.length) continue;
          const l = r.pick(lanes);
          const m = { t, b, lane: l, type: 'mine' };
          notes.push(m);
          byLane[l].push(m);
        }
      }
    }

    notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
    notes.forEach((n, i) => { n.id = i; });
    let units = 0;
    for (const n of notes) units += n.type === 'hold' ? 2 : n.type === 'mine' ? 0 : 1;
    // 1초 동안 가장 많은 노트 수
    const ts = notes.filter((n) => n.type !== 'mine').map((n) => n.t);
    let peak = 0, j = 0;
    for (let i = 0; i < ts.length; i++) { while (ts[i] - ts[j] > 1) j++; peak = Math.max(peak, i - j + 1); }
    const timeline = SP.timeline.build(comp, diffIdx);
    const kicks = comp.events.filter((e) => e.inst === 'kick').map((e) => e.b * spb);
    const crashes = comp.events.filter((e) => e.inst === 'crash' || e.inst === 'impact').map((e) => e.b * spb);
    return {
      notes, units, peak, timeline, kicks, crashes,
      count: notes.filter((n) => n.type !== 'mine').length,
      mines: notes.filter((n) => n.type === 'mine').length,
      holds: notes.filter((n) => n.type === 'hold').length,
      avgNps: ts.length / Math.max(1, (ts[ts.length - 1] || 1) - (ts[0] || 0)),
    };
  }
  return { generate, CFG };
})();
