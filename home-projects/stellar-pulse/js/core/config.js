// 게임 전체 설정값
SP.config = {
  LANES: 4,
  LANE_W: 1.25,            // 3D 공간에서 한 줄의 너비
  VIEW_DIST: 110,          // 노트가 보이기 시작하는 거리
  BASE_SPEED: 12,          // SPEED 1.0 일 때 1초에 움직이는 거리
  LEAD_IN: 2.2,            // 곡 시작 전 준비 시간(초)

  // 판정 범위(초). 아주 엄격해요.
  JUDGE: [
    { id: 'stellar', name: 'STELLAR', win: 0.020, score: 1.00, gauge: +0.5, color: '#7ff9ff' },
    { id: 'perfect', name: 'PERFECT', win: 0.042, score: 0.90, gauge: +0.35, color: '#ffe27a' },
    { id: 'great',   name: 'GREAT',   win: 0.072, score: 0.60, gauge: 0, color: '#6dff9e' },
    { id: 'good',    name: 'GOOD',    win: 0.105, score: 0.25, gauge: -2.5, color: '#c58cff' },
  ],
  MISS: { id: 'miss', name: 'MISS', score: 0, gauge: -9, color: '#ff3d6e' },
  MINE_GAUGE: -11,
  EARLY_POOR: 0.15,        // 이만큼 일찍 누르면 '빈 타격'이 아니라 MISS (헛치기 방지)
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
