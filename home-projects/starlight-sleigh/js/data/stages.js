// 스테이지 열두 곳(1부 여섯 + 2부 여섯) + 끝없는 밤 + 보스 러시
// pool: 나오는 방해꾼과 그 비율 / interval: 방해꾼이 나오는 간격(초) 처음→끝
(function () {
  const MAP = [[58, 196], [128, 150], [206, 186], [284, 140], [356, 176], [426, 118]];
  const S = XS.data.stages = [
    { id: 1, name: '눈꽃 마을', sub: '첫 배달의 밤', theme: 'village', song: 'jingle', speed: 58, houses: 22, gap: [135, 195], quota: 0.4, hazard: 0, snow: 0.8,
      pool: [['crow', 6], ['snowman', 3]], interval: [4.2, 2.9], tutorial: true },
    { id: 2, name: '전나무 숲', sub: '까마귀들의 하늘', theme: 'forest', song: 'deck', speed: 64, houses: 26, gap: [130, 190], quota: 0.4, hazard: 0.15, snow: 1,
      pool: [['crow', 5], ['crowV', 2], ['bat', 3], ['snowman', 3], ['owl', 2]], interval: [3.6, 2.4], boss: 'crowking', bossSong: 'godrest' },
    { id: 3, name: '별빛 도시', sub: '잠들지 않는 거리', theme: 'city', song: 'wish', speed: 70, houses: 28, gap: [125, 180], quota: 0.45, hazard: 0.15, snow: 0.7,
      pool: [['thief', 5], ['rocket', 3], ['crow', 3], ['bat', 3]], interval: [3.3, 2.2] },
    { id: 4, name: '얼음 항구', sub: '눈거인이 깨어난 바다', theme: 'harbor', song: 'joy', speed: 74, houses: 28, gap: [125, 180], quota: 0.45, hazard: 0.18, snow: 1,
      pool: [['spirit', 4], ['cloud', 3], ['bat', 3], ['thief', 3], ['snowman', 2], ['mine', 3]], interval: [3.2, 2.1], boss: 'golem', bossSong: 'godrest' },
    { id: 5, name: '오로라 산맥', sub: '바람이 우는 봉우리', theme: 'mountain', song: 'carol', speed: 80, houses: 30, gap: [122, 175], quota: 0.5, hazard: 0.22, snow: 1.2, wind: true,
      pool: [['cloud', 4], ['spirit', 4], ['crowV', 3], ['bat', 4], ['thief', 2], ['owl', 3], ['mine', 2]], interval: [3.0, 1.9] },
    { id: 6, name: '북극의 밤', sub: '서리 왕자의 성', theme: 'pole', song: 'godrest', speed: 84, houses: 30, gap: [120, 172], quota: 0.5, hazard: 0.22, snow: 1.4,
      pool: [['spirit', 5], ['cloud', 3], ['thief', 3], ['bat', 4], ['rocket', 2], ['snowman', 2], ['crowV', 2], ['owl', 3], ['mine', 3]], interval: [2.8, 1.8],
      boss: 'frost', bossSong: 'carol', bossBpm: 214 },
    // ── 2부: 지구 한 바퀴 ──
    { id: 7, name: '사탕 왕국', sub: '달콤한 지붕들', theme: 'candy', song: 'wish', songBpm: 190, speed: 80, houses: 30, gap: [122, 176], quota: 0.5, hazard: 0.18, snow: 0.9,
      pool: [['thief', 4], ['ghost', 4], ['bat', 3], ['owl', 3], ['rocket', 2]], interval: [2.9, 1.9] },
    { id: 8, name: '남쪽 섬', sub: '눈이 처음 내린 바다', theme: 'tropic', song: 'jingle', songBpm: 196, speed: 84, houses: 30, gap: [122, 176], quota: 0.5, hazard: 0.18, snow: 0.5,
      pool: [['crowV', 3], ['drone', 4], ['cloud', 3], ['mine', 3], ['thief', 2]], interval: [2.8, 1.8] },
    { id: 9, name: '장난감 공장', sub: '태엽이 멈추지 않는 밤', theme: 'toy', song: 'joy', songBpm: 150, speed: 86, houses: 32, gap: [120, 174], quota: 0.5, hazard: 0.2, snow: 0.8,
      pool: [['drone', 5], ['rocket', 4], ['ghost', 3], ['bat', 3]], interval: [2.8, 1.8], boss: 'robot', bossSong: 'carol' },
    { id: 10, name: '모래 언덕 마을', sub: '별이 가장 가까운 곳', theme: 'desert', song: 'tree', songBpm: 150, speed: 88, houses: 32, gap: [120, 172], quota: 0.5, hazard: 0.2, snow: 0.4, wind: true,
      pool: [['owl', 4], ['spirit', 3], ['ghost', 4], ['cloud', 3], ['mine', 3]], interval: [2.7, 1.7] },
    { id: 11, name: '별나라 정거장', sub: '지구가 내려다보이는 곳', theme: 'space', song: 'deck', songBpm: 172, speed: 92, houses: 34, gap: [118, 170], quota: 0.55, hazard: 0.22, snow: 0.6,
      pool: [['drone', 4], ['spirit', 4], ['mine', 4], ['ghost', 4], ['bat', 3], ['rocket', 2]], interval: [2.6, 1.6] },
    { id: 12, name: '새벽의 마을', sub: '해가 뜨기 전에', theme: 'dawn', song: 'carol', speed: 96, houses: 34, gap: [116, 168], quota: 0.55, hazard: 0.22, snow: 1,
      pool: [['spirit', 4], ['cloud', 3], ['thief', 3], ['ghost', 4], ['drone', 4], ['owl', 3], ['mine', 3], ['crowV', 2]], interval: [2.5, 1.5],
      boss: 'shadow', bossSong: 'godrest', bossBpm: 176 }
  ];
  S.forEach((s, i) => { s.map = MAP[i % 6]; });
  XS.data.parts = ['1부 · 크리스마스이브', '2부 · 지구 한 바퀴'];

  // 끝없는 밤: 풍경이 차례로 바뀌고 점점 빨라진다
  XS.data.endless = {
    id: 0, name: '끝없는 밤', sub: '어디까지 갈 수 있을까', theme: 'village', song: 'jingle', songBpm: 200,
    speed: 70, houses: Infinity, gap: [120, 170], quota: 0, hazard: 0.2, snow: 1, endless: true,
    pool: [['crow', 5], ['crowV', 2], ['bat', 4], ['snowman', 3], ['thief', 3], ['spirit', 3], ['cloud', 2], ['rocket', 2], ['owl', 3], ['mine', 3], ['ghost', 3], ['drone', 3]],
    interval: [3.2, 1.3]
  };
  // 보스 러시: 보스 다섯을 연달아 만난다
  XS.data.rush = {
    id: -1, name: '보스 러시', sub: '다섯 우두머리와 연달아 겨루기', theme: 'pole', song: 'godrest', bossSong: 'carol',
    speed: 70, houses: 0, gap: [120, 170], quota: 0, hazard: 0, snow: 1.2, pool: [], interval: [9, 9],
    rush: ['crowking', 'golem', 'frost', 'robot', 'shadow']
  };

  XS.stageById = id => (id === 0 ? XS.data.endless : id === -1 ? XS.data.rush : S.find(s => s.id === id));
})();
