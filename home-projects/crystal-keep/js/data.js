'use strict';
// 게임 데이터: 탑, 적, 지도, 웨이브
window.TD = window.TD || {};

TD.TILE = 2;          // 칸 하나의 크기 (3D 단위)
TD.BREAK = 16;        // 웨이브 사이 쉬는 시간 (초)
TD.SELL_RATE = 0.7;   // 팔 때 돌려받는 비율

TD.TOWERS = {
  arrow: {
    name: '화살탑', en: 'ARROW', key: '1', cost: 60, ground: true, air: true, color: '#f2c46d',
    desc: '빠르게 한 마리씩 쏜다. 하늘을 나는 적도 맞힌다.',
    lv: [
      { range: 7.0, dmg: 11, rate: 0.55 },
      { range: 8.0, dmg: 20, rate: 0.45, up: 70 },
      { range: 9.0, dmg: 34, rate: 0.36, up: 130 },
    ],
  },
  cannon: {
    name: '대포탑', en: 'CANNON', key: '2', cost: 100, ground: true, air: false, color: '#ff8a4c',
    desc: '포탄이 떨어진 자리 둘레를 모두 때린다. 하늘은 못 쏜다.',
    lv: [
      { range: 6.5, dmg: 30, rate: 1.6, splash: 2.3 },
      { range: 7.2, dmg: 54, rate: 1.45, splash: 2.7, up: 110 },
      { range: 7.8, dmg: 92, rate: 1.3, splash: 3.1, up: 190 },
    ],
  },
  frost: {
    name: '서리탑', en: 'FROST', key: '3', cost: 80, ground: true, air: true, color: '#7fd8ff',
    desc: '둘레의 적을 모두 얼려서 느리게 만든다.',
    lv: [
      { range: 5.5, dmg: 5, rate: 1.0, slow: 0.35, slowT: 1.6 },
      { range: 6.2, dmg: 10, rate: 0.95, slow: 0.45, slowT: 1.8, up: 90 },
      { range: 7.0, dmg: 17, rate: 0.9, slow: 0.55, slowT: 2.0, up: 150 },
    ],
  },
  tesla: {
    name: '번개탑', en: 'TESLA', key: '4', cost: 140, ground: true, air: true, pierce: true, color: '#c9a2ff',
    desc: '번개가 적 사이를 튀어 다닌다. 갑옷을 뚫는다.',
    lv: [
      { range: 6.0, dmg: 24, rate: 1.15, chain: 3 },
      { range: 6.6, dmg: 40, rate: 1.0, chain: 4, up: 140 },
      { range: 7.2, dmg: 64, rate: 0.85, chain: 6, up: 220 },
    ],
  },
};
TD.TOWER_ORDER = ['arrow', 'cannon', 'frost', 'tesla'];

TD.ENEMIES = {
  slime:  { name: '슬라임',       hp: 42,   speed: 2.6, gold: 5,   lives: 1,  armor: 0, gap: 0.85, size: 0.6,
            desc: '통통 튀며 길을 따라온다.' },
  wolf:   { name: '잿빛 늑대',    hp: 30,   speed: 4.7, gold: 5,   lives: 1,  armor: 0, gap: 0.5,  size: 0.6,
            desc: '아주 빠르다. 떼로 달려온다.' },
  golem:  { name: '바위 골렘',    hp: 200,  speed: 1.55, gold: 14, lives: 2,  armor: 6, gap: 1.8,  size: 0.9,
            desc: '갑옷이 두껍다. 번개는 갑옷을 뚫는다.' },
  bat:    { name: '그림자 박쥐',  hp: 48,   speed: 3.3, gold: 7,   lives: 1,  armor: 0, gap: 0.7,  size: 0.5, fly: true,
            desc: '하늘을 난다. 대포로는 못 맞힌다.' },
  shaman: { name: '도깨비 주술사', hp: 85,  speed: 2.2, gold: 12,  lives: 1,  armor: 1, gap: 1.6,  size: 0.6, heal: true,
            desc: '둘레의 적을 치료한다. 먼저 쓰러뜨리자.' },
  boss:   { name: '용암 거인',    hp: 3000, speed: 1.1, gold: 150, lives: 10, armor: 9, gap: 0,    size: 1.9, boss: true,
            desc: '포효하면 가까운 탑이 잠시 멈춘다.' },
};

// 지도: 길은 꺾이는 점(칸 좌표 [열, 행])으로, 막힌 곳은 [열, 행, 너비, 높이, 종류]
TD.MAPS = [
  {
    id: 'meadow', name: '초록 골짜기', en: 'VERDANT VALE', theme: 'meadow',
    desc: '수정이 처음 깨어난 평화로운 골짜기. 탑 쌓기를 익히기 좋다.',
    cols: 20, rows: 13, gold: 240, lives: 20, waves: 15, hpMul: 1.0,
    path: [[-1, 2], [4, 2], [4, 9], [9, 9], [9, 3], [14, 3], [14, 10], [18, 10]],
    block: [[0, 10, 3, 3, 'water'], [6, 4, 2, 3, 'tree'], [11, 6, 2, 2, 'rock'], [16, 2, 3, 3, 'water'], [0, 5, 2, 2, 'tree'], [11, 11, 2, 2, 'tree']],
  },
  {
    id: 'blossom', name: '벚꽃 언덕', en: 'BLOSSOM HILL', theme: 'blossom',
    desc: '꽃잎이 흩날리는 언덕. 개울 옆으로 길이 구불구불 이어진다.',
    cols: 20, rows: 13, gold: 250, lives: 20, waves: 15, hpMul: 1.15,
    path: [[-1, 6], [3, 6], [3, 2], [8, 2], [8, 10], [12, 10], [12, 4], [16, 4], [16, 9], [18, 9]],
    block: [[5, 5, 2, 4, 'water'], [0, 0, 2, 3, 'tree'], [10, 0, 3, 2, 'tree'], [14, 7, 1, 2, 'rock'], [0, 9, 3, 3, 'water'], [10, 5, 1, 3, 'tree'], [17, 0, 3, 2, 'water']],
  },
  {
    id: 'autumn', name: '단풍 숲', en: 'AMBER WOODS', theme: 'autumn',
    desc: '붉은 잎이 지는 숲. 길은 길지만 적이 더 많이 몰려온다.',
    cols: 20, rows: 13, gold: 250, lives: 20, waves: 16, hpMul: 1.5,
    path: [[-1, 1], [2, 1], [2, 11], [6, 11], [6, 1], [10, 1], [10, 11], [14, 11], [14, 3], [18, 3]],
    block: [[7, 4, 2, 3, 'water'], [11, 5, 2, 3, 'tree'], [3, 7, 2, 1, 'rock'], [16, 7, 3, 3, 'tree'], [3, 2, 1, 2, 'tree'], [15, 11, 3, 2, 'water'], [0, 5, 1, 3, 'rock']],
  },
  {
    id: 'desert', name: '모래 오아시스', en: 'SUNSAND OASIS', theme: 'desert',
    desc: '문이 두 개! 두 갈래 길이 가운데에서 만난다.',
    cols: 20, rows: 13, gold: 290, lives: 20, waves: 17, hpMul: 1.6,
    paths: [
      [[-1, 2], [7, 2], [7, 7], [11, 7], [11, 3], [15, 3], [15, 10], [18, 10]],
      [[-1, 11], [4, 11], [4, 7], [7, 7], [11, 7], [11, 3], [15, 3], [15, 10], [18, 10]],
    ],
    block: [[8, 9, 3, 3, 'water'], [12, 0, 3, 2, 'rock'], [1, 5, 2, 2, 'tree'], [16, 5, 2, 3, 'rock'], [8, 4, 2, 2, 'tree'], [0, 0, 2, 1, 'rock']],
  },
  {
    id: 'snow', name: '서리 고개', en: 'FROSTPEAK PASS', theme: 'snow',
    desc: '얼어붙은 길이 길게 굽이친다. 적들이 더 단단하다.',
    cols: 20, rows: 13, gold: 280, lives: 20, waves: 18, hpMul: 1.4,
    path: [[-1, 10], [3, 10], [3, 2], [7, 2], [7, 8], [11, 8], [11, 2], [16, 2], [16, 10], [18, 10]],
    block: [[5, 4, 1, 3, 'rock'], [9, 4, 1, 3, 'tree'], [13, 4, 2, 4, 'water'], [0, 0, 2, 3, 'tree'], [18, 0, 2, 4, 'rock'], [5, 11, 4, 2, 'water']],
  },
  {
    id: 'swamp', name: '반딧불 늪', en: 'GLOWMIRE', theme: 'swamp',
    desc: '반딧불이 반짝이는 밤의 늪. 위아래 두 문에서 적이 나온다.',
    cols: 20, rows: 13, gold: 300, lives: 20, waves: 19, hpMul: 2.05,
    paths: [
      [[3, -1], [3, 4], [9, 4], [9, 6], [13, 6], [13, 10], [16, 10], [16, 3], [18, 3]],
      [[3, 13], [3, 8], [9, 8], [9, 6], [13, 6], [13, 10], [16, 10], [16, 3], [18, 3]],
    ],
    block: [[0, 5, 2, 3, 'water'], [11, 8, 1, 4, 'water'], [5, 0, 3, 2, 'tree'], [14, 0, 2, 2, 'tree'], [10, 1, 2, 2, 'rock'], [5, 10, 3, 2, 'tree'], [17, 6, 3, 3, 'water']],
  },
  {
    id: 'lava', name: '용암 협곡', en: 'EMBER RIFT', theme: 'lava',
    desc: '용암이 흐르는 마지막 협곡. 거인이 깨어났다.',
    cols: 20, rows: 13, gold: 320, lives: 20, waves: 20, hpMul: 1.55,
    path: [[-1, 6], [5, 6], [5, 1], [10, 1], [10, 11], [15, 11], [15, 4], [18, 4]],
    block: [[1, 1, 3, 3, 'water'], [7, 4, 2, 5, 'water'], [12, 2, 2, 3, 'rock'], [1, 9, 3, 3, 'rock'], [17, 7, 3, 3, 'water'], [12, 7, 2, 2, 'tree']],
  },
];

TD.THEMES = {
  meadow: {
    skyTop: '#3f86d6', skyBot: '#d9eef7', fog: '#c4e0ee', fogNear: 70, fogFar: 190,
    grass: ['#4f9a3a', '#64ad45', '#468c34', '#72b552'], path: '#c19a64', path2: '#a47e4f',
    hill: '#4f8f3c', hill2: '#7d9b5b', peak: '#9aa08c', rock: '#8f8d86', water: '#2f9be0', liquid: 'water',
    sun: '#fff0d4', sunI: 2.2, hemiSky: '#cfe9ff', hemiGround: '#4a6a2c', hemiI: 0.75,
    trees: 'round', foliage: ['#3f8f35', '#4fa33e', '#2f7d2e', '#68b04a'], trunk: '#6b4a2e',
    particles: 'pollen', cloud: '#ffffff', flowers: true, crystal: '#5ff2ff', exposure: 1.0,
    props: 'meadow', critters: 'butterfly', lily: true,
  },
  snow: {
    skyTop: '#5d7fb8', skyBot: '#e4ecf6', fog: '#cfdcea', fogNear: 75, fogFar: 200,
    grass: ['#e3ebf3', '#d3dfeb', '#edf2f8', '#c9d7e5'], path: '#6f7d90', path2: '#5d6a7c',
    hill: '#e6edf5', hill2: '#c7d4e2', peak: '#ffffff', rock: '#7d8796', water: '#a8dcf2', liquid: 'ice',
    sun: '#fff1dc', sunI: 1.7, hemiSky: '#c9dcf5', hemiGround: '#6a7a90', hemiI: 0.6,
    trees: 'pine', foliage: ['#2e5d4a', '#356a54', '#244f3f', '#3d755c'], trunk: '#5a4232',
    particles: 'snow', cloud: '#f4f7fb', flowers: false, crystal: '#7fc8ff', exposure: 0.78,
    props: 'snow', critters: null, lily: false,
  },
  blossom: {
    skyTop: '#6fa6e8', skyBot: '#fbe6ef', fog: '#f3dbe6', fogNear: 70, fogFar: 190,
    grass: ['#6aa84a', '#7dba55', '#5e9a42', '#8cc263'], path: '#d8b48a', path2: '#bf9a72',
    hill: '#6aa04e', hill2: '#9ab872', peak: '#b4b0a0', rock: '#a29a96', water: '#4fb6e8', liquid: 'water',
    sun: '#fff0e6', sunI: 2.1, hemiSky: '#ffe2f0', hemiGround: '#55703a', hemiI: 0.8,
    trees: 'blossom', foliage: ['#ffb7d0', '#ff9fc0', '#ffd0e0', '#f58ab0', '#ffffff'], trunk: '#6b4636',
    particles: 'petal', cloud: '#ffffff', flowers: true, flowerCols: ['#ffffff', '#ffc2d8', '#ff8fb1', '#fff1a8'], crystal: '#7affd8', exposure: 1.0,
    props: 'blossom', critters: 'butterfly', lily: true, tuft: ['#6fb84e', '#8ccf62', '#5aa040'],
  },
  autumn: {
    skyTop: '#5f8fd0', skyBot: '#f6dcb6', fog: '#ecd2ae', fogNear: 70, fogFar: 185,
    grass: ['#6e8a3a', '#7c8f40', '#627c36', '#8a8642'], path: '#b08458', path2: '#8f6844',
    hill: '#7f7a3a', hill2: '#a8823c', peak: '#a09080', rock: '#948a80', water: '#3f9ad0', liquid: 'water',
    sun: '#ffe2b8', sunI: 1.9, hemiSky: '#ffe6c8', hemiGround: '#6a4a22', hemiI: 0.7,
    trees: 'autumn', foliage: ['#e0562a', '#f08a2a', '#f6b733', '#c8402a', '#d9762a'], trunk: '#5a3a24',
    particles: 'leaf', cloud: '#ffffff', flowers: false, crystal: '#6fe6ff', exposure: 0.98,
    props: 'autumn', critters: 'butterfly', lily: true, tuft: ['#a0a848', '#c0a040', '#8a9a3a', '#d08a30'],
  },
  desert: {
    skyTop: '#3e8ee0', skyBot: '#fbe8c4', fog: '#f2dcb4', fogNear: 75, fogFar: 200,
    grass: ['#e8c88c', '#ddb878', '#f0d49a', '#d2aa6c'], path: '#a8744a', path2: '#94643e',
    hill: '#e0b47a', hill2: '#c98e5a', peak: '#d89a64', rock: '#c27a4e', water: '#2fc2d8', liquid: 'water',
    sun: '#fff2d8', sunI: 2.0, hemiSky: '#d8ecff', hemiGround: '#a07848', hemiI: 0.7,
    trees: 'palm', foliage: ['#4f9a3a', '#5fae44', '#3f8a34'], trunk: '#9a7048',
    particles: 'sand', cloud: '#ffffff', flowers: false, crystal: '#5fd8ff', exposure: 0.9,
    props: 'desert', critters: null, lily: false, tuft: ['#b8b060', '#a8a050', '#c8b870'], tuftRate: 0.25,
  },
  swamp: {
    skyTop: '#0b1430', skyBot: '#2d3f5c', fog: '#1d2a3e', fogNear: 55, fogFar: 160,
    grass: ['#2f5a3c', '#38684a', '#284e34', '#3f6f4c'], path: '#6a5a46', path2: '#56483a',
    hill: '#24402e', hill2: '#2f4a3c', peak: '#3a4a48', rock: '#4f5a5c', water: '#1a4a3c', liquid: 'bog',
    sun: '#a8c4ff', sunI: 0.9, hemiSky: '#5a7ab8', hemiGround: '#14241a', hemiI: 0.65,
    trees: 'mushroom', foliage: ['#ff7ab8', '#7ad0ff', '#b48aff', '#7affb0'], trunk: '#e8dcc0',
    particles: 'firefly', cloud: '#2a3448', flowers: false, crystal: '#ffd86a', exposure: 1.15,
    props: 'swamp', critters: null, lily: true, night: true, tuft: ['#3f7a50', '#4f8a5a', '#2f6a44'],
  },
  lava: {
    skyTop: '#1d0d1c', skyBot: '#b4452b', fog: '#5b2a24', fogNear: 45, fogFar: 150,
    grass: ['#3b3232', '#463a36', '#322a2b', '#4d3f39'], path: '#7a5640', path2: '#5e4232',
    hill: '#2c2324', hill2: '#3d2d2a', peak: '#1c1617', rock: '#4a3f3c', water: '#ff5a14', liquid: 'lava',
    sun: '#ffb27a', sunI: 1.7, hemiSky: '#ff9a6a', hemiGround: '#2a1410', hemiI: 0.55,
    trees: 'dead', foliage: ['#3a2a22'], trunk: '#2b201b',
    particles: 'ember', cloud: '#3a2a2e', flowers: false, crystal: '#ff7ae8', exposure: 1.05,
    props: 'lava', critters: null, lily: false,
  },
};

// 웨이브 만들기: 각 웨이브는 무리 목록 [{type, count, gap}]
TD.makeWaves = function (total) {
  const W = [];
  for (let n = 1; n <= total; n++) {
    const g = [];
    const add = (type, count, gapMul = 1) => {
      const c = Math.max(1, Math.round(count));
      g.push({ type, count: c, gap: TD.ENEMIES[type].gap * gapMul });
    };
    if (n === 1) add('slime', 8, 1.15);
    else if (n === 2) { add('slime', 9); add('wolf', 4); }
    else if (n === 3) { add('wolf', 10, 0.9); }
    else if (n === total) {
      add('wolf', 8 + n * 0.3, 0.8); add('golem', 2 + n / 8); add('shaman', 2); add('boss', 1); add('bat', 6 + n * 0.3);
    } else {
      switch (n % 5) {
        case 1: add('slime', 7 + n * 0.8); add('wolf', 2 + n * 0.4, 0.9); break;
        case 2: add('wolf', 8 + n * 0.7, 0.85); add('slime', n * 0.4); break;
        case 3: add('slime', 5 + n * 0.5); add('golem', 1 + n / 4); if (n >= 6) add('shaman', n / 6); break;
        case 4: add('bat', 5 + n * 0.6); add('wolf', n * 0.4); break;
        case 0: add('golem', 1 + n / 4); add('shaman', 1 + n / 7); add('wolf', 4 + n * 0.5, 0.8); add('bat', 2 + n * 0.4); break;
      }
    }
    W.push(g);
  }
  return W;
};

// 웨이브가 진행될수록 단단해짐
TD.hpScale = function (n) { const k = n - 1; return 1 + 0.11 * k + 0.011 * k * k; };
TD.goldScale = function (n) { return 1 + 0.04 * (n - 1); };
TD.waveGold = function (n) { return 5 + 2 * n; };   // 웨이브가 시작될 때 받는 돈
