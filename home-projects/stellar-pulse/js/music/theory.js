// 음악 이론: 음계, 화음, 음 높이 → 주파수
SP.theory = (() => {
  const SCALES = {
    minor:    [0, 2, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    dorian:   [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
  };
  // 음계의 몇 번째 음(degree)을 MIDI 번호로. degree 는 음수나 7 이상도 돼요(옥타브 이동).
  function degMidi(root, scale, deg) {
    const s = SCALES[scale] || SCALES.minor;
    const o = Math.floor(deg / 7);
    const i = ((deg % 7) + 7) % 7;
    return root + o * 12 + s[i];
  }
  const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // 화음 구성음 (degree 기준: 1·3·5도, seventh 면 7도까지)
  const triad = (deg, seventh) => (seventh ? [deg, deg + 2, deg + 4, deg + 6] : [deg, deg + 2, deg + 4]);
  // 화음 구성음 중 target 과 가장 가까운 degree
  function nearestChordTone(target, chordDeg) {
    let best = target, bd = 99;
    for (let o = -2; o <= 3; o++) {
      for (const c of triad(chordDeg)) {
        const d = c + o * 7;
        const dist = Math.abs(d - target);
        if (dist < bd) { bd = dist; best = d; }
      }
    }
    return best;
  }
  return { SCALES, degMidi, freq, triad, nearestChordTone };
})();
