// 게임 전체 설정값
SP.config = {
  LANES: 4,
  LANE_W: 1.25,            // 3D 공간에서 한 줄의 너비
  VIEW_DIST: 110,          // 노트가 보이기 시작하는 거리
  BASE_SPEED: 12,          // SPEED 1.0 일 때 1초에 움직이는 거리
  LEAD_IN: 2.2,            // 곡 시작 전 준비 시간(초)

  // 판정 범위(초). 일찍(−)·늦게(+) 똑같이 ±win 안이면 그 판정. 아주 엄격해요.
  JUDGE: [
    { id: 'stellar', name: 'STELLAR', win: 0.022, score: 1.00, gauge: +0.5, color: '#7ff9ff' },
    { id: 'perfect', name: 'PERFECT', win: 0.045, score: 0.90, gauge: +0.4, color: '#ffe27a' },
    { id: 'great',   name: 'GREAT',   win: 0.076, score: 0.60, gauge: +0.1, color: '#6dff9e' },
    { id: 'good',    name: 'GOOD',    win: 0.110, score: 0.25, gauge: -2, color: '#c58cff' },
  ],
  MISS: { id: 'miss', name: 'MISS', score: 0, gauge: -8, color: '#ff3d6e' },
  MINE_GAUGE: -10,
  HOLD_RELEASE_GRACE: 0.09,// 롱노트 끝 직전 이만큼은 일찍 떼도 괜찮아요

  DIFFS: [
    { id: 'normal',  name: 'NORMAL',  color: '#53e6ff', missMul: 0.7 },
    { id: 'hard',    name: 'HARD',    color: '#ff9b3d', missMul: 1.0 },
    { id: 'stellar', name: 'STELLAR', color: '#ff3df2', missMul: 1.25 },
  ],

  LANE_COLORS: ['#2ef2ff', '#a06bff', '#a06bff', '#2ef2ff'],
  NOVA_COLOR: '#ffd86b',
  MINE_COLOR: '#ff2b55',

  DEFAULT_KEYS: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
  NOVA_KEY: 'Space',

  RANKS: [
    { r: 'SSS', min: 995000, color: '#ffffff' },
    { r: 'SS',  min: 985000, color: '#7ff9ff' },
    { r: 'S',   min: 970000, color: '#ffe27a' },
    { r: 'AA',  min: 940000, color: '#6dff9e' },
    { r: 'A',   min: 900000, color: '#6dff9e' },
    { r: 'B',   min: 800000, color: '#c58cff' },
    { r: 'C',   min: 700000, color: '#c58cff' },
    { r: 'D',   min: 0,      color: '#ff3d6e' },
  ],

  // 곡 선택 화면의 모드 (켜면 더 어려워요)
  MODS: [
    { id: 'sudden', key: '1', name: 'SUDDEN', desc: '노트가 늦게 나타나요' },
    { id: 'hidden', key: '2', name: 'HIDDEN', desc: '판정선 가까이에서 노트가 사라져요' },
    { id: 'mirror', key: '3', name: 'MIRROR', desc: '줄이 좌우로 뒤집혀요' },
    { id: 'death',  key: '4', name: 'DEATH',  desc: 'MISS 한 번이면 끝' },
    { id: 'perfectOnly', key: '5', name: 'P-ONLY', desc: 'GREAT 이하가 나오면 끝' },
    { id: 'nofail', key: '6', name: 'NO FAIL', desc: '쓰러지지 않아요 (기록은 따로 표시)' },
  ],
};
SP.config.rankOf = (score) => SP.config.RANKS.find((r) => score >= r.min);

// 세계선: 제 1 세계선(쉬움) / 제 2 세계선(원래 난이도). 곡 선택 화면에서 W 로 바꿔요.
SP.config.WORLDS = {
  1: { n: 1, name: '제 1 세계선', en: 'WORLD LINE 1', desc: '판정이 넉넉하고 노트가 적어요. 기믹도 순해요', color: '#6dffb0' },
  2: { n: 2, name: '제 2 세계선', en: 'WORLD LINE 2', desc: '원래 난이도. 엄격한 판정과 모든 기믹', color: '#ff4fd8' },
};
// 세계선별 레벨 숫자 (제 1 세계선은 훨씬 낮게)
SP.config.levelOf = (song, diffId, world) => (world === 1 ? Math.max(1, Math.round(song.levels[diffId] * 0.5)) : song.levels[diffId]);
// 기록 칸 이름: 제 1 세계선 기록은 따로 저장
SP.config.recKey = (diffId, world) => (world === 1 ? diffId + '@w1' : diffId);
// 제 1 세계선 판정: 범위 1.7배, 게이지가 훨씬 너그러움
SP.config.judgeCfg = (() => {
  let easy = null;
  return (world) => {
    const C = SP.config;
    if (world !== 1) return C;
    if (!easy) {
      const g = { stellar: 0.6, perfect: 0.5, great: 0.3, good: 0 };
      easy = Object.assign({}, C, {
        JUDGE: C.JUDGE.map((j) => Object.assign({}, j, { win: j.win * 1.7, gauge: g[j.id] })),
        MISS: Object.assign({}, C.MISS, { gauge: -4.5 }),
        MINE_GAUGE: -5,
        HOLD_RELEASE_GRACE: 0.2,
      });
    }
    return easy;
  };
})();
