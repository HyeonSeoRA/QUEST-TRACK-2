// 작곡기: 곡 정보(songs.js)를 받아 "언제 어떤 악기가 무슨 음을 치는지" 이벤트 목록을 만들어요.
// 소리(engine)도, 채보(generator)도 이 목록 하나에서 나오기 때문에 노트와 음악이 정확히 맞아요.
SP.composer = (() => {
  const { degMidi, triad, nearestChordTone } = SP.theory;
  const STEP = 0.25; // 16분음표 = 0.25 박

  // 드럼 패턴 (한 마디 16칸). x = 세게, o = 약하게
  const KITS = {
    four: {
      kick: ['x...x...x...x...'],
      snare: ['....x.......x...'],
      hat: 'x.x.x.x.x.x.x.x.', hat16: 'xxxxxxxxxxxxxxxx', ohat: '..x...x...x...x.',
    },
    dnb: {
      kick: ['x.........x.....', 'x.x.......x..x..'],
      snare: ['....x..o....x...', '....x.......x.o.'],
      hat: 'x.x.x.x.x.x.x.x.', hat16: 'x.xxx.x.x.xxx.xx', ohat: '......x.......x.',
    },
    hard: {
      kick: ['x...x...x...x...'],
      snare: ['....x.......x...'],
      hat: 'x.x.x.x.x.x.x.x.', hat16: 'xxxxxxxxxxxxxxxx', ohat: '..x...x...x...x.',
    },
  };
  const BASS = {
    four: { drop: '..x...x...x...x.', verse: '..x...x...x...x.' },
    dnb:  { drop: 'x.........x.....', verse: 'x...............' },
    hard: { drop: '..xx..xx..xx..xx', verse: '..x...x...x...x.' },
  };

  function hits(pattern, cb) {
    for (let i = 0; i < 16; i++) {
      const c = pattern[i];
      if (c === 'x') cb(i, 1);
      else if (c === 'o') cb(i, 0.45);
    }
  }

  // ---------- 멜로디 ----------
  // 2마디짜리 '동기(motif)': 리듬(시작 칸, 길이)과 음의 움직임(간격)
  function makeMotif(r, density, longMode) {
    const onsets = [];
    for (let s = 0; s < 32; s++) {
      let w;
      if (s % 16 === 0) w = 1.0;
      else if (s % 8 === 0) w = 0.8;
      else if (s % 4 === 0) w = 0.62;
      else if (s % 2 === 0) w = 0.42;
      else w = 0.2;
      if (longMode && s % 4 !== 0) w = 0;
      const p = Math.min(0.97, w * density * 1.3);
      if (s === 0 || r() < p) onsets.push(s);
    }
    const notes = [];
    for (let i = 0; i < onsets.length; i++) {
      const s = onsets[i];
      const gap = (i + 1 < onsets.length ? onsets[i + 1] : 32) - s;
      const len = Math.max(1, Math.min(longMode ? 12 : 8, gap));
      const moves = longMode ? [-2, -1, -1, 1, 1, 2, 0] : [-3, -2, -1, -1, 0, 1, 1, 2, 2, 3, 4, -4];
      notes.push({ s, len, mv: i === 0 ? 0 : r.pick(moves) });
    }
    return notes;
  }
  // 동기를 실제 음 높이(degree)로 바꿔요. 강박에서는 화음 구성음으로 맞춤
  function realize(motif, chordAt, startDeg, lo, hi, cutLast) {
    const out = [];
    let deg = startDeg;
    motif.forEach((n, i) => {
      if (cutLast && n.s >= 24) return;
      deg += n.mv;
      if (deg < lo) deg += 4; if (deg > hi) deg -= 4;
      const bar = n.s >> 4;
      if (n.s % 8 === 0 || i === 0) deg = nearestChordTone(deg, chordAt(bar));
      out.push({ s: n.s, len: n.len, deg });
    });
    return out;
  }

  function compose(song) {
    const r = SP.util.rng(song.id);
    const E = [];
    const add = (b, inst, m, d, v, extra) => E.push(Object.assign({ b, inst, m, d, v }, extra || {}));
    const kit = KITS[song.style];
    const root = song.root;
    const sc = song.scale;
    const spb = 60 / song.bpm;
    const motifs = {};
    const motifFor = (key, dens, long) => {
      if (!motifs[key]) {
        const mr = SP.util.rng(song.id + ':' + key);
        motifs[key] = [makeMotif(mr, dens, long), makeMotif(mr, dens, long)];
      }
      return motifs[key];
    };

    let bar = 0;
    const sections = [];
    let leadDeg = 9;
    song.sections.forEach((sec, si) => {
      const prog = song.progressions[sec.prog || 'A'];
      const startBeat = bar * 4;
      const info = { type: sec.type, startBeat, bars: sec.bars, t0: startBeat * spb, t1: (startBeat + sec.bars * 4) * spb, fx: sec.fx || {}, name: sec.name || sec.type };
      sections.push(info);
      const chordOf = (j) => prog[j % prog.length];
      const type = sec.type;
      const nextType = song.sections[si + 1] ? song.sections[si + 1].type : null;

      for (let j = 0; j < sec.bars; j++) {
        const B = (bar + j) * 4; // 이 마디의 시작 박
        const ch = chordOf(j);
        const tri = triad(ch, song.seventh);
        const last = j === sec.bars - 1;
        const tag = { sec: si, type };

        // ----- 패드(화음) -----
        if (type !== 'drop' || song.padInDrop) {
          tri.forEach((d) => add(B, 'pad', degMidi(root, sc, d), 4, type === 'drop' ? 0.35 : 0.6, tag));
        }
        // ----- 드럼 -----
        if (type === 'intro') {
          if (j >= sec.bars / 2) hits(kit.hat, (s, v) => add(B + s * STEP, 'hat', 0, 0.1, 0.35 * v, tag));
          if (j >= sec.bars - 2 && sec.bars > 2) hits('x...x...x...x...', (s) => add(B + s * STEP, 'kick', 0, 0.5, 0.8, tag));
        } else if (type === 'verse' || type === 'drop' || type === 'outro') {
          const strong = type === 'drop';
          if (j === 0 && type !== 'outro') add(B, 'crash', 0, 4, strong ? 1 : 0.7, tag);
          else if (j % 8 === 0) add(B, 'crash', 0, 4, 0.75, tag);
          const kp = kit.kick[j % kit.kick.length];
          const isFill = j % 8 === 7 || (last && nextType && nextType !== type);
          hits(kp, (s, v) => {
            if (type === 'outro' && j >= sec.bars / 2) return;
            if (isFill && s >= 12 && song.style !== 'dnb') return;
            add(B + s * STEP, 'kick', 0, 0.5, v, tag);
          });
          const sp = kit.snare[j % kit.snare.length];
          hits(sp, (s, v) => { if (!(isFill && s >= 12)) add(B + s * STEP, 'snare', 0, 0.3, v * 0.9, tag); });
          if (isFill && type !== 'outro') {
            // 마디 끝 필인: 16분 스네어
            for (let s = 12; s < 16; s++) add(B + s * STEP, 'snare', 0, 0.2, 0.55 + (s - 12) * 0.12, Object.assign({ fill: true }, tag));
          }
          hits(strong ? kit.hat16 : kit.hat, (s, v) => add(B + s * STEP, 'hat', 0, 0.1, (s % 4 === 2 ? 0.55 : 0.3) * v, tag));
          if (strong || song.style === 'hard') hits(kit.ohat, (s) => add(B + s * STEP, 'ohat', 0, 0.3, 0.4, tag));
        } else if (type === 'build') {
          const p = j / sec.bars;
          const isLastBar = last;
          for (let s = 0; s < 16; s += 4) if (!(isLastBar && s === 12)) add(B + s * STEP, 'kick', 0, 0.5, 0.85, tag);
          // 스네어 롤: 4분 → 8분 → 16분 → (마지막 마디) 32분
          let div = p < 0.25 ? 4 : p < 0.5 ? 2 : 1;
          const rollEnd = isLastBar ? 12 : 16;
          if (isLastBar && song.bpm <= 180) div = 0.5;
          if (isLastBar && song.bpm > 180) div = 1;
          for (let s = 0; s < rollEnd; s += div) {
            add(B + s * STEP, 'snare', 0, 0.15, 0.35 + 0.6 * ((j * 16 + s) / (sec.bars * 16)), Object.assign({ roll: true }, tag));
          }
          if (j === 0) add(B, 'riser', 0, sec.bars * 4, 1, tag);
          hits(kit.hat, (s, v) => add(B + s * STEP, 'hat', 0, 0.1, 0.3 * v, tag));
        } else if (type === 'break') {
          if (j === 0) add(B, 'crash', 0, 4, 0.5, tag);
          if (j >= sec.bars / 2) hits('....x.......x...', (s) => add(B + s * STEP, 'snare', 0, 0.3, 0.4, tag));
        }
        if (type === 'drop' && j === 0) add(B, 'impact', 0, 2, 1, tag);

        // ----- 베이스 -----
        const bassRoot = degMidi(root - 12, sc, ch);
        if (type === 'drop' || type === 'verse' || (type === 'build' && song.style === 'dnb')) {
          const bp = BASS[song.style][type === 'drop' ? 'drop' : 'verse'];
          const len = song.style === 'dnb' ? 1.6 : 0.22;
          hits(bp, (s) => add(B + s * STEP, 'bass', bassRoot + (song.style === 'hard' && s % 4 === 3 ? 12 : 0), len, 0.9, tag));
        } else if (type === 'break') {
          add(B, 'bass', bassRoot, 3.8, 0.5, tag);
        }

        // ----- 아르페지오 -----
        if (type !== 'break' || j >= sec.bars / 2) {
          const tones = [tri[0], tri[1], tri[2], tri[0] + 7];
          const order = [0, 1, 2, 3, 2, 1, 2, 3];
          const step = type === 'drop' || type === 'build' ? 1 : 2;
          for (let s = 0; s < 16; s += step) {
            const d = tones[order[(s / step) % order.length]] + 7;
            const v = type === 'intro' ? 0.25 + 0.4 * (j / sec.bars) : type === 'drop' ? 0.45 : 0.4;
            add(B + s * STEP, 'arp', degMidi(root, sc, d), step * STEP * 0.8, v, Object.assign({ s }, tag));
          }
        }
      }

      // ----- 리드 멜로디 (4마디 프레이즈 단위) -----
      const dens = { intro: 0, verse: 0.38, build: 0.0, drop: song.leadDensity || 0.72, break: 0.32, outro: 0 }[type];
      if (dens > 0) {
        const long = type === 'break';
        const [m1, m2] = motifFor(type + (sec.motif || ''), dens, long);
        for (let ph = 0; ph < sec.bars; ph += 4) {
          const answer = (ph / 4) % 2 === 1;
          for (let half = 0; half < 2; half++) {
            if (ph + half * 2 >= sec.bars) break;
            const motif = half === 1 && answer ? m2 : m1;
            const b0 = ph + half * 2;
            const chordAt = (b) => chordOf(b0 + b);
            const notes = realize(motif, chordAt, half === 0 ? 9 : leadDeg, 4, 15, false);
            notes.forEach((n) => {
              const beat = (bar + b0) * 4 + n.s * STEP;
              const d = n.len * STEP;
              add(beat, 'lead', degMidi(root + 12, sc, n.deg), d * 0.92, long ? 0.55 : 0.7, { sec: si, type, deg: n.deg, step: n.s });
            });
            if (notes.length) leadDeg = notes[notes.length - 1].deg;
          }
        }
      }
      bar += sec.bars;
    });

    E.sort((a, b) => a.b - b.b);
    const totalBeats = bar * 4;
    return { song, events: E, sections, totalBeats, spb, duration: totalBeats * spb + 2.5 };
  }

  return { compose };
})();
