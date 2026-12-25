'use strict';
// 직업 6종 — 직업마다 그림, 능력치, 패시브, 고유 기술(Q), 대표 무기가 달라요.
// hit = 공격 그림에서 칼이 닿는 프레임, hp/st/spd = 체력·기력·이동 속도 배율
const CLASSES = {
  knight: {
    name: '기사', spr: 'knight', ph: 45, weapon: 'longsword', hp: 1, st: 1, spd: 1, col: '#c8d0e0',
    hit: { attack1: 4, attack2: 2, attack3: 4 },
    desc: '방패와 장검을 든 균형 잡힌 전사. 처음 시작하기 좋아요.',
    passive: '방어할 때 받는 피해와 기력 소모 25% 감소',
    skill: { name: '수호의 맹세', desc: '4초 동안 받는 피해가 절반, 맞아도 움찔하지 않아요.', cd: 720, kind: 'ward' },
  },
  paladin: {
    name: '성기사', spr: 'paladin', ph: 51, weapon: 'greatsword', hp: 1.2, st: 1, spd: 0.95, col: '#ffe8a0', need: 'warden',
    hit: { attack1: 3, attack2: 3, attack3: 3 },
    desc: '두꺼운 갑옷의 성기사. 튼튼하고, 빛으로 적을 태우며 상처를 낫게 해요.',
    passive: '최대 체력 +20%, 물약 회복량 +15%',
    skill: { name: '성스러운 빛', desc: '주변에 빛을 터뜨려 적을 태우고 체력을 12% 회복해요.', cd: 900, kind: 'holy',
      move: { anim: 'cast', a0: -90, a1: -90, s: 16, a: 2, r: 20, dmg: 2, poise: 40, stam: 0, holy: true } },
  },
  samurai: {
    name: '검객', spr: 'samurai', ph: 52, weapon: 'katana', hp: 0.95, st: 1.15, spd: 1.06, col: '#ff7a8a',
    hit: { attack1: 4, attack2: 4, attack3: 4 },
    desc: '붉은 띠를 두른 검객. 빠르고, 한 번의 베기가 날카로워요.',
    passive: '치명타 피해 +30%',
    skill: { name: '일섬', desc: '번개처럼 앞으로 베고 지나가요. 지나가는 동안 무적.', cd: 420, kind: 'move',
      move: { anim: 'dash', a0: 10, a1: 10, s: 6, a: 12, r: 16, dmg: 2.6, poise: 45, stam: 0, lunge: 10, iframes: true, box: [-6, -28, 28, 28] } },
  },
  duelist: {
    name: '쌍검사', spr: 'duelist', ph: 41, weapon: 'daggers', hp: 0.9, st: 1.2, spd: 1.08, col: '#d8c0a0', need: 'beast',
    hit: { attack1: 4, attack2: 3, attack3: 6 },
    desc: '맨몸에 두 칼을 쥔 쌍검사. 피하는 데 능하고 반격이 매서워요.',
    passive: '완벽 회피가 더 쉬워지고, 반격 기회가 1.5배 길어요',
    skill: { name: '칼날 폭풍', desc: '주변을 여섯 번 연달아 베어요.', cd: 600, kind: 'move',
      move: { anim: 'frenzy', a0: -60, a1: 60, s: 6, a: 30, r: 18, dmg: 0.75, hits: 6, poise: 12, stam: 0, box: [-26, -32, 52, 32] } },
  },
  huntress: {
    name: '사냥꾼', spr: 'huntress', ph: 42, weapon: 'spear', hp: 0.9, st: 1.1, spd: 1.12, col: '#a8d070',
    hit: { attack1: 3, attack2: 3, attack3: 3 },
    desc: '두건을 쓴 창 사냥꾼. 날쌔게 움직이며 멀리서 창을 던져요.',
    passive: '이동 속도 +12%, 구르기 기력 25% 감소',
    skill: { name: '창 던지기', desc: '창 세 자루를 한꺼번에 던져요. 창은 적을 꿰뚫어요.', cd: 360, kind: 'move',
      move: { anim: 'cast', a0: -20, a1: 0, s: 10, a: 2, r: 14, dmg: 1.1, poise: 15, stam: 0, spears: true } },
  },
  wizard: {
    name: '마법사', spr: 'wizard', ph: 72, weapon: 'staff', hp: 0.85, st: 1.2, spd: 1, col: '#b88aff', need: 'witch',
    hit: { attack1: 3, attack2: 4, attack3: 3 },
    desc: '보랏빛 로브의 마법사. 몸은 약하지만 마법이 강해요.',
    passive: '지팡이(마법) 피해 +25%',
    skill: { name: '유성 부르기', desc: '적이 있는 곳에 유성 세 개를 떨어뜨려요.', cd: 720, kind: 'move',
      move: { anim: 'cast', a0: -90, a1: -90, s: 18, a: 2, r: 20, dmg: 1.6, poise: 30, stam: 0, meteors: true } },
  },
};
const CLASS_ORDER = ['knight', 'samurai', 'huntress', 'paladin', 'duelist', 'wizard'];
function classUnlocked(id) { const c = CLASSES[id]; return !c.need || !!Save.d.beaten[c.need]; }
function curClass() { return CLASSES[Save.d.cls] ? Save.d.cls : 'knight'; }
