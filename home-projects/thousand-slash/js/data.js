/* 데이터 — 적, 우두머리, 아이템, 스테이지 구성 */
window.GM = {};

// 난이도: 적 체력·피해·동시 공격 수
GM.DIFF = [
  { name: '이야기', desc: '이야기를 즐기고 싶은 분께. 적이 약하고 덜 덤벼요.', hp: 0.8, dmg: 0.6, tokens: 3, cap: 12 },
  { name: '보통', desc: '권장 난이도예요. 몰려오는 적을 쓸어 담는 맛이 있어요.', hp: 1.0, dmg: 0.8, tokens: 5, cap: 18 },
  { name: '도전', desc: '적이 강하고 훨씬 많이 덤벼요. 숙련자를 위한 난이도예요.', hp: 1.3, dmg: 1.05, tokens: 7, cap: 24 }
];

// 적 정의. role: melee | runner | archer | guard | bomber | brute | boss
// atks: {anim,fps,hit:[시작,끝 프레임],reach,dmg,kb,lunge,dash,dashF,w(가중치),min,max(거리),windup,kind,rel,...}
GM.ED = {
  grunt: {
    name: '그림자 사냥꾼', skin: 'grunt', hp: 14, hw: 11, speed: 66, range: 36, windup: 0.34, cdMin: 0.5, cdMax: 1.3, role: 'melee',
    score: 100, souls: 2, soulVal: 2.2, drop: 0.04, stun: 0.4,
    atks: [
      { anim: 'attack', fps: 14, hit: [3, 3], reach: 38, dmg: 6, lunge: 30, kb: 110, w: 3, min: 0, max: 70 },
      { anim: 'attack_3', fps: 16, hit: [2, 5], reach: 46, dmg: 9, dash: 170, dashF: [2, 5], kb: 140, w: 2, min: 55, max: 130, windup: 0.5 }
    ]
  },
  runner: {
    name: '붉은 자객', skin: 'runner', hp: 10, hw: 10, speed: 92, range: 40, windup: 0.28, cdMin: 0.4, cdMax: 0.9, role: 'runner',
    score: 150, souls: 2, soulVal: 2.4, drop: 0.05, stun: 0.34,
    atks: [
      { anim: 'attack_3', fps: 18, hit: [2, 5], reach: 48, dmg: 8, dash: 260, dashF: [2, 5], kb: 150, w: 1, min: 40, max: 160, windup: 0.4, retreat: true }
    ]
  },
  archer: {
    name: '독침 궁수', skin: 'archer', hp: 12, hw: 10, speed: 58, range: 150, windup: 0.5, cdMin: 1.4, cdMax: 2.4, role: 'archer',
    score: 150, souls: 2, soulVal: 2.4, drop: 0.05, stun: 0.4,
    atks: [
      { anim: 'attack_2', fps: 12, hit: [9, 9], reach: 0, dmg: 0, kb: 0, w: 1, min: 40, max: 220, kind: 'throw', rel: 3, proj: { type: 'kunai', speed: 190, dmg: 7, count: 1 }, windup: 0.55 }
    ]
  },
  blade: {
    name: '검귀', skin: 'blade', hp: 34, hw: 11, speed: 48, range: 44, windup: 0.46, cdMin: 0.7, cdMax: 1.6, role: 'melee',
    score: 300, souls: 3, soulVal: 3, drop: 0.07, stun: 0.32,
    atks: [
      { anim: 'attack', fps: 12, hit: [2, 2], reach: 46, dmg: 10, lunge: 35, kb: 130, chain: 0.45, chainTo: 1, w: 3, min: 0, max: 70 },
      { anim: 'attack_2', fps: 12, hit: [2, 3], reach: 50, dmg: 12, lunge: 30, kb: 150, w: 0, min: 0, max: 70 }
    ]
  },
  guard: {
    name: '철갑 무사', skin: 'guard', hp: 46, hw: 12, speed: 40, range: 46, windup: 0.6, cdMin: 1.0, cdMax: 2.0, role: 'guard',
    score: 400, souls: 3, soulVal: 3.5, drop: 0.09, stun: 0.3, shield: true,
    atks: [
      { anim: 'attack_2', fps: 11, hit: [2, 3], reach: 52, dmg: 14, lunge: 40, kb: 220, w: 1, min: 0, max: 80 }
    ]
  },
  bomber: {
    name: '화약쟁이', skin: 'bomber', hp: 30, hw: 11, speed: 44, range: 150, windup: 0.6, cdMin: 2.0, cdMax: 3.2, role: 'bomber',
    score: 300, souls: 3, soulVal: 3, drop: 0.08, stun: 0.36,
    atks: [
      { anim: 'attack', fps: 9, hit: [9, 9], reach: 0, dmg: 0, kb: 0, w: 1, min: 70, max: 240, kind: 'throw', rel: 2, proj: { type: 'firepot', dmg: 12 }, windup: 0.6 }
    ]
  },
  brute: {
    name: '괴력 거한', skin: 'brute', hp: 240, hw: 24, speed: 34, range: 80, windup: 0.6, cdMin: 0.9, cdMax: 1.7, role: 'brute',
    score: 1500, souls: 8, soulVal: 3, drop: 1, poise: 60, stun: 0.6, big: true,
    atks: [
      { anim: 'attack', fps: 12, hit: [3, 4], reach: 84, dmg: 16, lunge: 40, kb: 200, w: 3, min: 0, max: 100 },
      { anim: 'attack_3', fps: 11, hit: [5, 6], reach: 98, dmg: 24, kb: 300, kind: 'shock', rel: 5, shock: 15, w: 2, min: 0, max: 120, windup: 0.85 }
    ]
  },
  ogre: {
    name: '흑철 거인', skin: 'ogre', hp: 320, hw: 24, speed: 38, range: 80, windup: 0.55, cdMin: 0.8, cdMax: 1.5, role: 'brute',
    score: 2000, souls: 10, soulVal: 3, drop: 1, poise: 70, stun: 0.6, big: true,
    atks: [
      { anim: 'attack', fps: 12, hit: [3, 4], reach: 84, dmg: 18, lunge: 45, kb: 210, w: 3, min: 0, max: 100 },
      { anim: 'attack_2', fps: 12, hit: [3, 4], reach: 90, dmg: 22, lunge: 50, kb: 230, w: 3, min: 0, max: 100 },
      { anim: 'attack_3', fps: 11, hit: [5, 6], reach: 98, dmg: 26, kb: 300, kind: 'shock', rel: 5, shock: 16, w: 2, min: 0, max: 120, windup: 0.85 }
    ]
  },

  // ── 우두머리 ──
  boss1: {
    name: '참수귀', sub: '목을 베는 거인', skin: 'ogre', hp: 540, hw: 26, speed: 36, range: 88, windup: 0.55, cdMin: 0.6, cdMax: 1.2, role: 'boss',
    score: 10000, souls: 0, drop: 1, poise: 90, stun: 0.7, big: true, boss: true, speedMul: [1, 1.15, 1.3],
    atks: [
      { anim: 'attack', fps: 12, hit: [3, 4], reach: 88, dmg: 16, lunge: 45, kb: 220, pw: [3, 3, 3], min: 0, max: 110 },
      { anim: 'attack_2', fps: 12, hit: [3, 4], reach: 92, dmg: 20, lunge: 55, kb: 240, pw: [3, 3, 3], min: 0, max: 110 },
      { anim: 'attack_3', fps: 11, hit: [5, 6], reach: 100, dmg: 26, kb: 320, kind: 'shock', rel: 5, shock: 16, pw: [2, 3, 4], min: 0, max: 130, windup: 0.8 },
      { anim: 'jump', fps: 8, kind: 'leap', reach: 70, dmg: 22, kb: 300, shock: 14, pw: [0, 2, 3], min: 70, max: 260, windup: 0.6 },
      { anim: 'attack_3', fps: 11, hit: [9, 9], reach: 0, dmg: 0, kb: 0, kind: 'summon', rel: 5, adds: ['grunt', 'grunt', 'runner'], limit: 4, pw: [0, 2, 2], min: 0, max: 400, windup: 0.9 }
    ]
  },
  twinA: {
    name: '홍란', sub: '쌍둥이 사냥꾼', skin: 'twinA', hp: 300, hw: 20, speed: 78, range: 70, windup: 0.4, cdMin: 0.5, cdMax: 1.0, role: 'boss',
    score: 6000, souls: 0, drop: 0.6, poise: 50, stun: 0.5, big: true, boss: true, twin: true, speedMul: [1, 1.3, 1.3],
    atks: [
      { anim: 'attack', fps: 14, hit: [3, 3], reach: 74, dmg: 12, lunge: 40, kb: 180, chain: 0.5, chainTo: 1, pw: [3, 3, 3], min: 0, max: 90 },
      { anim: 'attack_2', fps: 14, hit: [3, 3], reach: 76, dmg: 13, lunge: 40, kb: 190, pw: [0, 0, 0], min: 0, max: 90 },
      { anim: 'attack_3', fps: 16, hit: [2, 5], reach: 80, dmg: 16, dash: 300, dashF: [2, 5], kb: 240, pw: [3, 3, 3], min: 70, max: 260, windup: 0.5 },
      { anim: 'attack_2', fps: 12, hit: [9, 9], reach: 0, dmg: 0, kind: 'throw', rel: 3, proj: { type: 'kunai', speed: 210, dmg: 9, count: 3, spread: 0.2 }, pw: [2, 2, 2], min: 90, max: 300, windup: 0.5 }
    ]
  },
  twinB: {
    name: '청란', sub: '쌍둥이 사냥꾼', skin: 'twinB', hp: 300, hw: 20, speed: 78, range: 70, windup: 0.4, cdMin: 0.5, cdMax: 1.0, role: 'boss',
    score: 6000, souls: 0, drop: 0.6, poise: 50, stun: 0.5, big: true, boss: true, twin: true, speedMul: [1, 1.3, 1.3],
    atks: [
      { anim: 'attack', fps: 14, hit: [3, 3], reach: 74, dmg: 12, lunge: 40, kb: 180, chain: 0.5, chainTo: 1, pw: [3, 3, 3], min: 0, max: 90 },
      { anim: 'attack_2', fps: 14, hit: [3, 3], reach: 76, dmg: 13, lunge: 40, kb: 190, pw: [0, 0, 0], min: 0, max: 90 },
      { anim: 'attack_3', fps: 16, hit: [2, 5], reach: 80, dmg: 16, dash: 300, dashF: [2, 5], kb: 240, pw: [3, 3, 3], min: 70, max: 260, windup: 0.5 },
      { anim: 'attack_2', fps: 12, hit: [9, 9], reach: 0, dmg: 0, kind: 'throw', rel: 3, proj: { type: 'kunai', speed: 210, dmg: 9, count: 3, spread: 0.2 }, pw: [2, 2, 2], min: 90, max: 300, windup: 0.5 }
    ]
  },
  boss3: {
    name: '철벽장군', sub: '무너지지 않는 방패', skin: 'general', hp: 640, hw: 24, speed: 38, range: 90, windup: 0.5, cdMin: 0.7, cdMax: 1.4, role: 'boss',
    score: 12000, souls: 0, drop: 1, poise: 100, stun: 0.9, big: true, boss: true, shield: true, speedMul: [1, 1.12, 1.25],
    atks: [
      { anim: 'attack', fps: 12, hit: [2, 2], reach: 92, dmg: 16, lunge: 50, kb: 230, chain: 0.5, chainTo: 1, pw: [3, 3, 3], min: 0, max: 110 },
      { anim: 'attack_2', fps: 11, hit: [2, 3], reach: 96, dmg: 20, lunge: 60, kb: 340, pw: [0, 0, 0], min: 0, max: 110 },
      { anim: 'attack', fps: 11, hit: [9, 9], kind: 'throw', rel: 2, proj: { type: 'firepot', dmg: 14 }, pw: [2, 2, 3], min: 120, max: 300, windup: 0.6 },
      { anim: 'attack', fps: 14, hit: [2, 3], reach: 96, dmg: 22, dash: 300, dashF: [1, 3], kb: 320, pw: [2, 3, 3], min: 90, max: 280, windup: 0.7 }
    ]
  },
  shadow: {
    name: '그림자', sub: '또 하나의 나', skin: 'shadow', hp: 520, hw: 12, speed: 72, range: 52, windup: 0.3, cdMin: 0.35, cdMax: 0.8, role: 'boss',
    score: 14000, souls: 0, drop: 1, poise: 60, stun: 0.4, big: true, boss: true, mirror: true, speedMul: [1, 1.15, 1.3],
    atks: [
      { anim: 'attack', fps: 16, hit: [2, 3], reach: 58, dmg: 11, lunge: 70, kb: 100, chain: 0.85, chainTo: 1, pw: [3, 3, 3], min: 0, max: 80 },
      { anim: 'attack_2', fps: 16, hit: [2, 3], reach: 64, dmg: 13, lunge: 80, kb: 120, chain: 0.7, chainTo: 2, pw: [0, 0, 0], min: 0, max: 80 },
      { anim: 'attack', fps: 11, hit: [3, 4], reach: 104, dmg: 20, lunge: 110, kb: 260, pw: [0, 0, 0], min: 0, max: 80 },
      { anim: 'attack', fps: 14, hit: [9, 9], kind: 'throw', rel: 3, proj: { type: 'swave', speed: 210, dmg: 12, count: 1 }, pw: [3, 3, 3], min: 70, max: 300, windup: 0.4 },
      { anim: 'attack_2', fps: 16, hit: [2, 3], reach: 66, dmg: 14, lunge: 90, kb: 140, blink: true, pw: [3, 3, 3], min: 60, max: 300, windup: 0.35 }
    ]
  },
  boss5: {
    name: '화염 승려', sub: '불꽃을 부리는 자', skin: 'monk', hp: 700, hw: 24, speed: 38, range: 90, windup: 0.5, cdMin: 0.7, cdMax: 1.3, role: 'boss',
    score: 16000, souls: 0, drop: 1, poise: 100, stun: 0.8, big: true, boss: true, speedMul: [1, 1.15, 1.3],
    atks: [
      { anim: 'attack', fps: 12, hit: [2, 2], reach: 92, dmg: 17, lunge: 50, kb: 230, chain: 0.4, chainTo: 1, pw: [3, 3, 3], min: 0, max: 110 },
      { anim: 'attack_2', fps: 11, hit: [2, 3], reach: 96, dmg: 21, lunge: 55, kb: 250, pw: [0, 0, 0], min: 0, max: 110 },
      { anim: 'attack', fps: 11, hit: [9, 9], kind: 'throw', rel: 2, proj: { type: 'firepot', dmg: 14, count: 3, spread: 0.45 }, pw: [3, 3, 3], min: 100, max: 300, windup: 0.6 },
      { anim: 'attack_2', fps: 9, hit: [9, 9], kind: 'rain', rel: 2, count: 5, dmg: 18, pw: [2, 3, 4], min: 0, max: 400, windup: 0.8 },
      { anim: 'attack_2', fps: 9, hit: [9, 9], kind: 'summon', rel: 2, adds: ['bomber', 'bomber'], limit: 3, pw: [0, 2, 2], min: 0, max: 400, windup: 0.9 }
    ]
  },
  lord: {
    name: '혈참귀', sub: '피에 물든 군주', skin: 'lord', hp: 1200, hw: 36, speed: 44, range: 120, windup: 0.5, cdMin: 0.6, cdMax: 1.1, role: 'boss',
    score: 30000, souls: 0, drop: 1, poise: 140, stun: 0.8, big: true, boss: true, speedMul: [1, 1.18, 1.35],
    atks: [
      { anim: 'attack', fps: 12, hit: [3, 4], reach: 128, dmg: 20, lunge: 60, kb: 260, pw: [3, 3, 3], min: 0, max: 150 },
      { anim: 'attack_2', fps: 12, hit: [3, 4], reach: 136, dmg: 24, lunge: 70, kb: 280, kind: 'shock', rel: 4, shock: 14, pw: [3, 3, 3], min: 0, max: 150 },
      { anim: 'attack_3', fps: 11, hit: [5, 6], reach: 148, dmg: 32, kb: 380, kind: 'shock', rel: 5, shock: 20, pw: [3, 3, 3], min: 0, max: 170, windup: 0.8 },
      { anim: 'jump', fps: 8, kind: 'leap', reach: 100, dmg: 28, kb: 340, shock: 18, pw: [0, 2, 3], min: 100, max: 280, windup: 0.6 },
      { anim: 'attack_3', fps: 9, hit: [9, 9], kind: 'rain', rel: 5, count: 6, dmg: 20, pw: [0, 2, 3], min: 0, max: 400, windup: 0.9 },
      { anim: 'attack_3', fps: 9, hit: [9, 9], kind: 'summon', rel: 5, adds: ['blade', 'runner', 'runner', 'archer'], limit: 5, pw: [0, 1, 1], min: 0, max: 400, windup: 0.9 }
    ]
  }
};

// 아이템: 체력이 낮으면 음식이, 필살기가 없으면 두루마리가 더 잘 나와요
GM.ITEMS = {
  apple: { name: '사과', heal: 15, w: 30 },
  meat: { name: '구운 고기', heal: 40, w: 14 },
  scroll: { name: '필살 두루마리', scroll: 1, w: 10 },
  orb: { name: '혼의 구슬', gauge: 30, w: 16 },
  elixir: { name: '영약', heal: 100, w: 1.5 }
};

// 부술 수 있는 물건: hp, 크기(충돌 반폭), 이름
GM.PROPS = {
  barrel: { hp: 3, hw: 9, h: 20 },
  crate: { hp: 3, hw: 10, h: 18 },
  jar: { hp: 2, hw: 8, h: 18 },
  lantern: { hp: 3, hw: 8, h: 24 }
};

// 스테이지 (x = 이 지점에 카메라가 닿으면 시작, lock = 카메라 고정, waves = 적 묶음)
// 글자: g 사냥꾼, r 자객, a 궁수, b 검귀, s 철갑무사, m 화약쟁이, B 거한, O 흑철거인, 1~6 우두머리
GM.STAGES = [
  {
    id: 1, name: '황혼의 폐허', en: 'RUINS AT DUSK', theme: 'ruins', world: 2900, music: 's1', props: ['barrel', 'crate', 'jar', 'lantern'],
    encs: [
      { x: 330, lock: false, waves: ['ggg'] },
      { x: 700, waves: ['gggg', 'ggr'] },
      { x: 1080, waves: ['ggaa', 'gggr', 'rr'] },
      { x: 1480, waves: ['bgg', 'ggaa', 'brg'] },
      { x: 1860, waves: ['ggggr', 'baa', 'B'] },
      { x: 2240, waves: ['ggbr', 'aarg', 'bbgg'] },
      { x: 2580, boss: true, waves: ['1'] }
    ]
  },
  {
    id: 2, name: '달빛 대나무 숲', en: 'MOONLIT BAMBOO', theme: 'bamboo', world: 3100, music: 's2', props: ['jar', 'crate', 'jar', 'lantern'],
    encs: [
      { x: 330, lock: false, waves: ['ggar'] },
      { x: 720, waves: ['rrgg', 'aagg'] },
      { x: 1100, waves: ['sgg', 'raa', 'sbg'] },
      { x: 1500, waves: ['ggrr', 'saag', 'bbrr'] },
      { x: 1900, waves: ['rrraa', 'ssg', 'B'] },
      { x: 2300, waves: ['gggrr', 'sbaa', 'brrg'] },
      { x: 2780, boss: true, waves: ['2'] }
    ]
  },
  {
    id: 3, name: '불타는 마을', en: 'VILLAGE ON FIRE', theme: 'village', world: 3300, music: 's3', props: ['barrel', 'crate', 'barrel', 'jar'],
    encs: [
      { x: 330, lock: false, waves: ['ggm'] },
      { x: 700, waves: ['mggg', 'rrm'] },
      { x: 1100, waves: ['bmg', 'smg', 'aarr'] },
      { x: 1500, waves: ['mmgg', 'bsb', 'rrmm'] },
      { x: 1920, waves: ['gggm', 'sbma', 'B'] },
      { x: 2320, waves: ['mmrr', 'sbbm', 'ggaarm'] },
      { x: 2640, waves: ['bbsm', 'mmmg', 'O'] },
      { x: 2980, boss: true, waves: ['3'] }
    ]
  },
  {
    id: 4, name: '눈보라 고개', en: 'BLIZZARD PASS', theme: 'snow', world: 3300, music: 's4', props: ['crate', 'jar', 'crate', 'lantern'],
    encs: [
      { x: 330, lock: false, waves: ['rrr'] },
      { x: 700, waves: ['rraa', 'gggrr'] },
      { x: 1100, waves: ['aaarr', 'sbrr', 'mmaa'] },
      { x: 1500, waves: ['rrrr', 'sssg', 'bbaa'] },
      { x: 1900, waves: ['rrraag', 'sbmm', 'O'] },
      { x: 2300, waves: ['rrrrr', 'saabm', 'bbrr'] },
      { x: 2660, waves: ['ssbb', 'raaamm', 'B'] },
      { x: 2980, boss: true, waves: ['4'] }
    ]
  },
  {
    id: 5, name: '지하 사원', en: 'UNDERGROUND SHRINE', theme: 'temple', world: 3500, music: 's5', props: ['jar', 'lantern', 'jar', 'crate'],
    encs: [
      { x: 330, lock: false, waves: ['bbg'] },
      { x: 700, waves: ['bssg', 'mmrr'] },
      { x: 1100, waves: ['sssb', 'aaamm', 'B'] },
      { x: 1500, waves: ['bbbrr', 'sssmm', 'rrraa'] },
      { x: 1900, waves: ['ssbbm', 'aarrmm', 'O'] },
      { x: 2300, waves: ['bbssg', 'mmmrr', 'BB'] },
      { x: 2700, waves: ['rrrraa', 'sssbb', 'mmmaa'] },
      { x: 3180, boss: true, waves: ['5'] }
    ]
  },
  {
    id: 6, name: '혈월의 성', en: 'CASTLE OF THE BLOOD MOON', theme: 'castle', world: 3800, music: 's6', props: ['barrel', 'jar', 'crate', 'lantern'],
    encs: [
      { x: 330, lock: false, waves: ['bbrr'] },
      { x: 700, waves: ['sbbg', 'mmaarr'] },
      { x: 1100, waves: ['sssbb', 'rrraam', 'O'] },
      { x: 1500, waves: ['bbbsm', 'rrrrr', 'ssmmaa'] },
      { x: 1900, waves: ['sbbmm', 'rrraaa', 'BO'] },
      { x: 2300, waves: ['ssssb', 'mmmmrr', 'bbbaa'] },
      { x: 2700, waves: ['rrrrrr', 'sssbbm', 'OO'] },
      { x: 3100, waves: ['bbbssm', 'rrraaamm', 'BO'] },
      { x: 3480, boss: true, waves: ['6'] }
    ]
  }
];
GM.BOSS_CODE = { 1: ['boss1'], 2: ['twinA'], 3: ['boss3'], 4: ['shadow'], 5: ['boss5'], 6: ['lord'] };
GM.CODE = { g: 'grunt', r: 'runner', a: 'archer', b: 'blade', s: 'guard', m: 'bomber', B: 'brute', O: 'ogre' };

// 스테이지 2의 '2' 는 쌍둥이(홍란 + 청란)
GM.expandCode = function (ch) {
  if (ch === '2') return ['twinA', 'twinB'];
  if (GM.BOSS_CODE[ch]) return GM.BOSS_CODE[ch];
  return [GM.CODE[ch]];
};
// 핵앤슬래시답게 잔챙이는 무리로 몰려와요 (사냥꾼·자객·궁수는 약 1.9배, 나머지는 조금 더)
GM.CROWD = 2.3;
GM.expandWave = function (str) {
  const out = [];
  for (const ch of str) out.push(...GM.expandCode(ch));
  const extra = [];
  for (const t of out) {
    const d = GM.ED[t];
    if (d.big) continue;
    const f = (t === 'grunt' || t === 'runner' || t === 'archer') ? GM.CROWD - 1 : 0.3;
    const n = Math.floor(f) + (Math.random() < (f % 1) ? 1 : 0);
    for (let i = 0; i < n; i++) extra.push(t);
  }
  const all = out.concat(extra);
  // 우두머리/큰 적은 앞쪽에 두고 나머지는 섞어요
  const bigs = all.filter(t => GM.ED[t].big), rest = all.filter(t => !GM.ED[t].big);
  for (let i = rest.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return bigs.concat(rest);
};
// 일반 적은 조금 더 빠르고, 전리품은 더 자주 나와요
for (const k in GM.ED) { const d = GM.ED[k]; if (!d.boss) { d.speed = Math.round(d.speed * 1.12); d.drop = Math.min(1, d.drop * 1.8); } }


// ── 이야기 ──
GM.HERO = { name: '무영', hanja: '無影' };
GM.STORY = {
  prologue: [
    { who: '', text: '천 개의 칼날을 거느린 혈참귀가 변방의 마을들을 차례로 불태웠다.' },
    { who: '', text: '살아남은 검객 하나가 붉은 달이 뜬 성을 향해 홀로 길을 나선다.' },
    { who: '무영', text: '…끝내러 간다. 이 칼이 부러지기 전에.' }
  ],
  chapters: [
    '무너진 성문 너머에서 첫 번째 칼날들이 몰려온다.',
    '대나무 숲의 정적 속에, 낯익은 발소리가 가까워진다.',
    '불타는 마을은 말없이 길을 비춘다.',
    '눈보라 속에서 누군가 같은 걸음으로 걸어온다.',
    '사원 깊은 곳에서 불꽃을 부리는 자가 기다린다.',
    '붉은 달 아래, 마지막 문이 열린다.'
  ],
  boss: {
    boss1: [{ who: '참수귀', text: '여기서 돌아가라, 애송이. 목이 아깝지 않느냐.' }, { who: '무영', text: '비켜라.' }],
    twinA: [{ who: '홍란', text: '오랜만이야, 무영. 아직도 혼자 다니는구나.' }, { who: '청란', text: '이번에는 놓치지 않아.' }],
    boss3: [{ who: '철벽장군', text: '내 방패는 천 번의 칼을 받아 냈다. 네 칼은 몇 번째지?' }],
    shadow: [{ who: '그림자', text: '나는 네가 베어 온 모든 것의 무게다.' }, { who: '무영', text: '…그렇다면 그 무게째 넘어서겠다.' }],
    boss5: [{ who: '화염 승려', text: '모든 것은 재가 되고, 재는 다시 길이 된다.' }],
    lord: [{ who: '혈참귀', text: '천 번째 칼날이 제 발로 걸어왔구나.' }, { who: '무영', text: '이 칼로 끝낸다.' }]
  },
  ending: [
    { who: '', text: '붉은 달이 기울고, 성 위로 첫 햇살이 번졌다.' },
    { who: '', text: '천 개의 칼날은 침묵했고, 검객은 칼집에 칼을 거두었다.' },
    { who: '무영', text: '…이제야 길이 보이는군.' }
  ]
};

// ── 강화 (챕터를 마칠 때마다 하나 고르고, 같은 걸 또 고르면 더 강해져요) ──
GM.UPS = [
  { id: 'hp', name: '강인한 육체', desc: '최대 체력 +20', icon: '体', max: 5 },
  { id: 'dmg', name: '벼려진 칼날', desc: '공격력 +12%', icon: '刃', max: 5 },
  { id: 'speed', name: '바람의 발', desc: '이동 속도 +8%, 대시 재사용 -15%', icon: '風', max: 4 },
  { id: 'scroll', name: '두루마리 장인', desc: '필살 두루마리를 1개 더 지니고 시작해요', icon: '巻', max: 3 },
  { id: 'gauge', name: '혼의 공명', desc: '각성 게이지가 30% 더 빨리 차요', icon: '魂', max: 4 },
  { id: 'leech', name: '생명 흡수', desc: '적을 쓰러뜨릴 때마다 체력 +2', icon: '命', max: 4 },
  { id: 'armor', name: '철의 의지', desc: '받는 피해 -8%', icon: '盾', max: 4 },
  { id: 'combo', name: '끊이지 않는 검', desc: '연속 타격이 유지되는 시간 +0.6초', icon: '連', max: 3 }
];
