/* 공통 상수와 작은 도구들 */
'use strict';
// 화면 크기는 창에 맞춰 바뀌어요 (ui.js 의 resize 가 setView 를 불러요).
// 게임 속 세상은 바닥이 항상 y = FLOOR 인 고정 좌표계이고, 그릴 때만 VOFF 만큼 옮겨서 화면 아래에 맞춰요.
let W = 640, H = 360;              // 지금 화면 해상도 (도트 단위)
const FLOOR = 400;                 // 바닥 윗면 y (세상 좌표)
const FLOOR_PAD = 46;              // 화면 맨 아래에서 바닥 윗면까지 거리
const WORLD_H = FLOOR + 48;        // 배경 그림의 세로 길이 (H 는 이보다 커지지 않아요)
let VOFF = H - FLOOR_PAD - FLOOR;  // 세상 좌표 → 화면 좌표로 옮기는 값 (y 에 더해요)
function setView(w, h) { W = w; H = h; VOFF = H - FLOOR_PAD - FLOOR; }
const DT = 1 / 60;                 // 한 번에 계산하는 시간 (고정 간격)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const approach = (v, to, d) => (v < to ? Math.min(v + d, to) : Math.max(v - d, to));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// 같은 씨앗이면 같은 숫자가 나오는 난수 (방 모양을 매번 똑같이 만들 때 써요)
function seeded(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 저장 (막혀 있어도 게임은 돌아가요)
function saveDefaults() {
  return {
    bestRoom: 0, bestCoins: 0, totalCoins: 0, runs: 0, kills: 0,
    gold: 0, gems: 0, potions: 1, meal: false, tod: 0,       // 마을: 모은 돈, 보석, 회복약, 식사 버프, 시간대(0 낮 1 저녁 2 밤)
    job: 'warrior',                                          // 지금 직업
    up: { hp: 0, atk: 0, boot: 0, luck: 0 },                 // 상점 영구 강화 단계
    quest: { id: null, prog: {}, notified: false },          // 지금 받은 전직 퀘스트
    seenTown: false, deaths: 0, jobs: ['warrior']
  };
}
function deepMerge(base, add) {
  for (const k in add) {
    if (add[k] && typeof add[k] === 'object' && !Array.isArray(add[k]) && base[k] && typeof base[k] === 'object') deepMerge(base[k], add[k]);
    else base[k] = add[k];
  }
  return base;
}
const Save = {
  key: 'one-hit-dungeon:v1',
  data: saveDefaults(),
  load() {
    try { deepMerge(this.data, JSON.parse(localStorage.getItem(this.key) || '{}')); } catch (e) { /* 무시 */ }
  },
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* 무시 */ }
  },
  reset() { this.data = saveDefaults(); this.save(); }
};
