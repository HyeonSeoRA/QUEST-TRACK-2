// 음악 재생기 — 악보(가락 + 화음 이름)를 읽어 반주를 스스로 붙이고 끝없이 되풀이한다
(function () {
  const A = XS.audio, I = XS.inst;
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6], sus: [0, 5, 7] };
  const freq = m => 440 * Math.pow(2, (m - 69) / 12);

  function pitch(name) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!m) throw new Error('모르는 음: ' + name);
    return 12 * (parseInt(m[3], 10) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  function chord(name) {
    const m = /^([A-G])([#b]?)(m7|m|7|dim|sus)?$/.exec(name);
    if (!m) throw new Error('모르는 화음: ' + name);
    return { root: SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), iv: QUAL[m[3] || ''] };
  }

  // "E4:1 G4:.5 -:2" → [{t, d, m}]
  function parseMelody(str, shift) {
    const out = [];
    let t = 0;
    for (const tok of str.replace(/\|/g, ' ').split(/\s+/)) {
      if (!tok) continue;
      const [n, ds] = tok.split(':');
      const d = parseFloat(ds);
      if (n !== '-') out.push({ t, d, m: pitch(n) + (shift || 0) * 12 });
      t += d;
    }
    return { notes: out, len: t };
  }
  // "C | F,G7 | C" → [{t, d, root, iv}]
  function parseChords(str, beats) {
    const out = [];
    let t = 0;
    for (const bar of str.split('|')) {
      const names = bar.trim().split(',').map(s => s.trim()).filter(Boolean);
      if (!names.length) continue;
      const d = beats / names.length;
      for (const n of names) {
        const c = chord(n), prev = out[out.length - 1];
        if (prev && prev.root === c.root && prev.iv === c.iv && Math.floor(prev.t / beats) === Math.floor(t / beats)) prev.d += d;
        else out.push({ t, d, root: c.root, iv: c.iv });
        t += d;
      }
    }
    return { segs: out, len: t };
  }

  // 악보 한 토막을 "언제 무슨 악기로 무슨 음을" 목록으로 바꾼다
  function compile(song, part) {
    const beats = song.beats, st = song.style || {}, ev = [];
    const mel = parseMelody(part.melody, song.octave);
    const ch = parseChords(part.chords, beats);
    if (Math.abs(mel.len - ch.len) > 0.01) console.warn('[music] ' + song.name + ': 가락 ' + mel.len + '박 / 화음 ' + ch.len + '박');
    const len = ch.len;
    const lead = song.lead || 'bell';
    for (const n of mel.notes) {
      ev.push({ t: n.t, d: n.d, m: n.m, inst: lead, v: 0.3 });
      if (st.double !== false) ev.push({ t: n.t, d: n.d, m: n.m - 12, inst: 'flute', v: 0.1 });
    }
    if (part.melody2) for (const n of parseMelody(part.melody2, song.octave).notes) ev.push({ t: n.t, d: n.d, m: n.m, inst: 'flute', v: 0.12 });

    for (const s of ch.segs) {
      const bassM = 36 + s.root, padBase = 48 + s.root, arpBase = 60 + s.root;
      if (st.pad !== false) for (const iv of s.iv.slice(0, 3)) ev.push({ t: s.t, d: s.d, m: padBase + iv, inst: 'pad', v: 0.035 });
      if (st.bass === 'waltz') {
        for (let b = 0; b < s.d; b += beats) {
          ev.push({ t: s.t + b, d: 1, m: bassM, inst: 'bass', v: 0.24 });
          for (let k = 1; k < Math.min(beats, s.d - b); k++) for (const iv of s.iv.slice(0, 3)) ev.push({ t: s.t + b + k, d: 0.5, m: arpBase + iv - 12, inst: 'pluck', v: 0.05 });
        }
      } else if (st.bass === 'pedal') {
        ev.push({ t: s.t, d: s.d, m: bassM, inst: 'bass', v: 0.26 });
      } else if (st.bass !== 'none') {
        ev.push({ t: s.t, d: Math.min(s.d, 2), m: bassM, inst: 'bass', v: 0.24 });
        if (s.d >= 4) ev.push({ t: s.t + 2, d: 2, m: bassM + 7 > 47 ? bassM - 5 : bassM + 7, inst: 'bass', v: 0.2 });
        else if (s.d >= 3 && beats === 3) ev.push({ t: s.t + 2, d: 1, m: bassM + 7 > 47 ? bassM - 5 : bassM + 7, inst: 'bass', v: 0.16 });
      }
      if (st.arp) {
        const pat = [0, 1, 2, 1];
        for (let k = 0; k * 0.5 < s.d; k++) {
          const iv = s.iv[pat[k % 4] % s.iv.length];
          ev.push({ t: s.t + k * 0.5, d: 0.5, m: arpBase + iv, inst: 'pluck', v: 0.045 });
        }
      }
    }

    const bars = Math.round(len / beats);
    for (let b = 0; b < bars; b++) {
      const t0 = b * beats;
      const dr = (t, kind, v) => ev.push({ t: t0 + t, drum: kind, v });
      if (st.drums === 'sleigh') {
        for (let k = 0; k < beats; k++) { dr(k, 'jingle', k % 2 ? 0.07 : 0.1); dr(k + 0.5, 'jingle', 0.04); }
        dr(0, 'kick', 0.28); dr(2, 'kick', 0.2); dr(1, 'snare', 0.07); dr(3, 'snare', 0.07);
      } else if (st.drums === 'soft') {
        for (let k = 0; k < beats; k++) dr(k, 'jingle', k === 0 ? 0.08 : 0.04);
      } else if (st.drums === 'waltz') {
        dr(0, 'kick', 0.2); dr(0, 'jingle', 0.09); dr(1, 'jingle', 0.045); dr(2, 'jingle', 0.045);
      } else if (st.drums === 'drive') {
        dr(0, 'kick', 0.32);
        for (let k = 0; k < beats * 2; k++) dr(k * 0.5, 'hat', k % 2 ? 0.05 : 0.09);
        dr(beats === 3 ? 2 : 1, 'snare', 0.12);
        if (beats === 4) { dr(2, 'kick', 0.26); dr(3, 'snare', 0.12); }
        dr(0, 'jingle', 0.06);
      }
    }
    ev.sort((a, b) => a.t - b.t);
    return { ev, len };
  }

  const cache = {};
  function getCompiled(id) {
    if (!cache[id]) {
      const song = XS.songs[id];
      cache[id] = { body: compile(song, song), intro: song.intro ? compile(song, song.intro) : null };
    }
    return cache[id];
  }

  const M = XS.music = {
    current: null, wanted: null, _st: null,

    // 같은 곡이 이미 나오고 있으면 그대로 둔다
    play(id, o) {
      o = o || {};
      const key = id + '@' + (o.bpm || '');
      M.wanted = { id, o, key };
      if (!A.ready) return;
      if (M.current === key) return;
      M.stop(0.35);
      const song = XS.songs[id];
      if (!song) return;
      const comp = getCompiled(id);
      const gain = A.ctx.createGain();
      gain.gain.value = song.vol == null ? 1 : song.vol;
      gain.connect(A.musicBus);
      M.current = key;
      M._st = {
        gain, spb: 60 / (o.bpm || song.bpm),
        part: comp.intro || comp.body, body: comp.body,
        pos: 0, start: A.now() + 0.12
      };
    },

    stop(fade) {
      const st = M._st;
      M.current = null; M._st = null;
      if (!st || !A.ready) return;
      const t = A.now(), f = fade == null ? 0.4 : fade;
      st.gain.gain.setValueAtTime(st.gain.gain.value, t);
      st.gain.gain.linearRampToValueAtTime(0.0001, t + f);
      setTimeout(() => { try { st.gain.disconnect(); } catch (e) { /* 이미 끊김 */ } }, (f + 2.5) * 1000);
    },

    // 소리가 처음 켜졌을 때 기다리던 곡을 튼다
    kick() { if (M.wanted && !M.current) M.play(M.wanted.id, M.wanted.o); },

    tick() {
      const st = M._st;
      if (!st || !A.ready || A.ctx.state !== 'running') return;
      const now = A.now(), ahead = now + 0.35;
      let guard = 0;
      while (guard++ < 400) {
        if (st.pos >= st.part.ev.length) {
          st.start += st.part.len * st.spb;
          st.part = st.body; st.pos = 0;
          continue;
        }
        const e = st.part.ev[st.pos];
        let t = st.start + e.t * st.spb;
        if (t > ahead) break;
        if (t < now - 0.02) { st.start += now - t + 0.05; t = st.start + e.t * st.spb; }   // 밀렸으면 지금에 맞춤
        st.pos++;
        if (e.drum) I[e.drum](t, e.v, st.gain);
        else I[e.inst](t, freq(e.m), e.d * st.spb, e.v, st.gain);
      }
    }
  };
  setInterval(M.tick, 40);
})();
