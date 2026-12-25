// 곡 목록. 음악은 composer.js 가 이 정보로 직접 작곡해요.
// fx: 3D 연출(난이도별로 켜짐). 값의 의미는 chart/timeline.js 참고.
//   roll  : 화면이 좌우로 기울어짐(도)          bend : 트랙이 휘어짐 [좌우, 위아래]
//   speed : [[마디, 배속, 최소난이도]]          flip : [[마디, 길이(마디)]] 화면이 뒤집힘 (STELLAR)
//   spin  : 화면이 한 바퀴 돎 (마디 수)          dark : 노트가 판정선 가까이서 희미해짐 (STELLAR)
// 이야기 순서: 1장 태양계 → 2장 은하계 → 3장 ?의 우주
SP.CHAPTERS = [
  null,
  { n: 1, name: '태양계', en: 'SOL SYSTEM', colors: ['#ffc34d', '#ff6a3d', '#1c0c04'] },
  { n: 2, name: '은하계', en: 'MILKY WAY', colors: ['#b48cff', '#ff4fd8', '#120a30'] },
  { n: 3, name: '?의 우주', en: 'UNKNOWN', colors: ['#ff3d3d', '#7a1cff', '#0c0206'] },
];
SP.SONGS = [
  {
    id: 'signal-lost', title: 'Signal Lost', kr: '끊어진 신호', artist: 'SYNTH//CORE',
    bpm: 128, root: 57, scale: 'minor', style: 'four', seventh: false, leadDensity: 0.62,
    colors: ['#2ef2ff', '#6a5bff', '#0a1640'], levels: { normal: 4, hard: 9, stellar: 12 },
    chapter: 1, preview: 44, story: '태양계 끝, 해왕성 너머 중계소에서 마지막 신호가 흘러나온다.',
    progressions: { A: [0, 5, 2, 6], B: [3, 0, 5, 4] },
    sections: [
      { type: 'intro', bars: 4 },
      { type: 'verse', bars: 8, fx: { roll: 4 } },
      { type: 'build', bars: 4, fx: { speed: [[2, 1.25, 1]] } },
      { type: 'drop', bars: 16, fx: { roll: 7, bend: [0.6, 0.2], speed: [[0, 1.0, 1], [8, 1.3, 2]] } },
      { type: 'break', bars: 8, prog: 'B', fx: { bend: [-0.6, 0.4], speed: [[0, 0.75, 1]] } },
      { type: 'build', bars: 4, fx: { speed: [[0, 1.0, 1]], spin: 4 } },
      { type: 'drop', bars: 16, fx: { roll: 9, bend: [0.9, -0.2], flip: [[8, 4]], speed: [[0, 1.15, 1]] } },
      { type: 'outro', bars: 4, fx: { speed: [[0, 1, 1]] } },
    ],
  },
  {
    id: 'nebula-drive', title: 'Nebula Drive', kr: '성운 질주', artist: 'ASTRAL//GRID',
    bpm: 148, root: 54, scale: 'minor', style: 'four', seventh: true, leadDensity: 0.74,
    colors: ['#ff4fd8', '#7a5cff', '#1d0a3a'], levels: { normal: 6, hard: 11, stellar: 14 },
    chapter: 2, preview: 52, story: '태양계를 벗어나자 분홍빛 성운이 빛의 고속도로를 열어 준다.',
    progressions: { A: [0, 6, 5, 6], B: [5, 6, 0, 0] },
    sections: [
      { type: 'intro', bars: 8, fx: { roll: 3 } },
      { type: 'build', bars: 8, fx: { speed: [[4, 1.2, 1], [6, 1.45, 2]], bend: [0.3, 0.3] } },
      { type: 'drop', bars: 16, fx: { roll: 8, bend: [1.0, 0.3], speed: [[0, 1.1, 1], [12, 0.6, 2], [14, 1.6, 2]], dark: true } },
      { type: 'break', bars: 8, prog: 'B', fx: { bend: [-0.8, 0.5], speed: [[0, 0.8, 1]] } },
      { type: 'build', bars: 8, fx: { speed: [[0, 1.0, 1], [6, 1.6, 2]], spin: 8 } },
      { type: 'drop', bars: 16, fx: { roll: 12, bend: [-1.1, 0.4], flip: [[4, 4], [12, 2]], speed: [[0, 1.25, 1], [8, 0.7, 2], [10, 1.5, 2]] } },
      { type: 'outro', bars: 4, fx: { speed: [[0, 1, 1]] } },
    ],
  },
  {
    id: 'pulsar-cascade', title: 'Pulsar Cascade', kr: '펄서 폭포', artist: 'NULL//VECTOR',
    bpm: 174, root: 50, scale: 'harmonic', style: 'dnb', seventh: false, leadDensity: 0.7,
    colors: ['#7dff6a', '#22d1ff', '#03211e'], levels: { normal: 8, hard: 13, stellar: 16 },
    chapter: 2, preview: 44, story: '초당 수백 번 도는 죽은 별의 빛줄기를 타고 은하 중심으로 떨어진다.',
    progressions: { A: [0, 5, 3, 4], B: [5, 3, 0, 4] },
    sections: [
      { type: 'intro', bars: 8, fx: { roll: 4 } },
      { type: 'build', bars: 8, fx: { speed: [[0, 1.0, 1], [4, 1.3, 2], [6, 1.7, 3]] } },
      { type: 'drop', bars: 16, fx: { roll: 10, bend: [1.1, 0.5], speed: [[0, 1.15, 1], [8, 0.55, 2], [9, 1.5, 2]], dark: true } },
      { type: 'break', bars: 8, prog: 'B', fx: { bend: [-0.6, -0.4], speed: [[0, 0.7, 1]], spin: 8 } },
      { type: 'build', bars: 8, fx: { speed: [[0, 1.1, 1], [6, 1.9, 3]] } },
      { type: 'drop', bars: 24, fx: { roll: 14, bend: [-1.2, 0.6], flip: [[4, 4], [16, 4]], speed: [[0, 1.25, 1], [8, 0.6, 2], [9, 1.35, 2], [20, 1.8, 3]], dark: true } },
      { type: 'outro', bars: 4, fx: { speed: [[0, 1, 1]] } },
    ],
  },
  {
    id: 'event-horizon', title: 'Event Horizon', kr: '사건의 지평선', artist: 'Σ//SINGULARITY',
    bpm: 192, root: 48, scale: 'phrygian', style: 'hard', seventh: false, leadDensity: 0.78,
    colors: ['#ff3d3d', '#ffb13d', '#250505'], levels: { normal: 10, hard: 15, stellar: 18 },
    chapter: 3, preview: 40, story: '빛조차 돌아오지 못하는 검은 지평선. 그 너머에서 누군가 박자를 되받아 치고 있다.',
    progressions: { A: [0, 1, 5, 6], B: [0, 3, 1, 0] },
    sections: [
      { type: 'intro', bars: 8, fx: { roll: 5, bend: [0.3, -0.3] } },
      { type: 'verse', bars: 8, fx: { roll: 6, speed: [[0, 1.1, 1], [4, 1.3, 2]] } },
      { type: 'build', bars: 8, fx: { speed: [[0, 1.0, 1], [4, 1.5, 2], [6, 2.0, 3]], spin: 4 } },
      { type: 'drop', bars: 16, fx: { roll: 14, bend: [1.3, 0.6], flip: [[8, 4]], speed: [[0, 1.2, 1], [4, 0.6, 2], [5, 1.6, 2], [12, 0.5, 3], [13, 2.0, 3]], dark: true } },
      { type: 'break', bars: 8, prog: 'B', fx: { bend: [-1.0, 0.8], speed: [[0, 0.65, 1]], spin: 8 } },
      { type: 'build', bars: 8, fx: { speed: [[0, 1.2, 1], [4, 1.7, 2], [6, 2.2, 3]] } },
      { type: 'drop', bars: 24, fx: { roll: 18, bend: [-1.4, 0.7], flip: [[4, 2], [8, 2], [16, 8]], speed: [[0, 1.35, 1], [8, 0.5, 2], [9, 1.7, 2], [16, 1.0, 2], [20, 2.2, 3]], dark: true } },
      { type: 'outro', bars: 4, fx: { speed: [[0, 1, 1]] } },
    ],
  },
];
