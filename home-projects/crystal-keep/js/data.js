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
    id: 'snow', name: '서리 고개', en: 'FROSTPEAK PASS', theme: 'snow',
    desc: '얼어붙은 길이 길게 굽이친다. 적들이 더 단단하다.',
    cols: 20, rows: 13, gold: 280, lives: 20, waves: 18, hpMul: 1.4,
    path: [[-1, 10], [3, 10], [3, 2], [7, 2], [7, 8], [11, 8], [11, 2], [16, 2], [16, 10], [18, 10]],
    block: [[5, 4, 1, 3, 'rock'], [9, 4, 1, 3, 'tree'], [13, 4, 2, 4, 'water'], [0, 0, 2, 3, 'tree'], [18, 0, 2, 4, 'rock'], [5, 11, 4, 2, 'water']],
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
  },
  snow: {
    skyTop: '#5d7fb8', skyBot: '#e4ecf6', fog: '#cfdcea', fogNear: 75, fogFar: 200,
    grass: ['#e3ebf3', '#d3dfeb', '#edf2f8', '#c9d7e5'], path: '#6f7d90', path2: '#5d6a7c',
    hill: '#e6edf5', hill2: '#c7d4e2', peak: '#ffffff', rock: '#7d8796', water: '#a8dcf2', liquid: 'ice',
    sun: '#fff1dc', sunI: 1.7, hemiSky: '#c9dcf5', hemiGround: '#6a7a90', hemiI: 0.6,
    trees: 'pine', foliage: ['#2e5d4a', '#356a54', '#244f3f', '#3d755c'], trunk: '#5a4232',
    particles: 'snow', cloud: '#f4f7fb', flowers: false, crystal: '#7fc8ff', exposure: 0.82,
  },
  lava: {
    skyTop: '#1d0d1c', skyBot: '#b4452b', fog: '#5b2a24', fogNear: 45, fogFar: 150,
    grass: ['#3b3232', '#463a36', '#322a2b', '#4d3f39'], path: '#7a5640', path2: '#5e4232',
    hill: '#2c2324', hill2: '#3d2d2a', peak: '#1c1617', rock: '#4a3f3c', water: '#ff5a14', liquid: 'lava',
    sun: '#ffb27a', sunI: 1.7, hemiSky: '#ff9a6a', hemiGround: '#2a1410', hemiI: 0.55,
    trees: 'dead', foliage: ['#3a2a22'], trunk: '#2b201b',
    particles: 'ember', cloud: '#3a2a2e', flowers: false, crystal: '#ff7ae8', exposure: 1.05,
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
