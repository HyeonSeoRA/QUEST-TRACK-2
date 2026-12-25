'use strict';
// 무기 8종 — 각 무기는 약공격 연타, 강공격(누르고 있으면 모으기), 점프 공격, 무기 기술을 가져요.
// 숫자 뜻: a0→a1 휘두르는 각도, s 준비 프레임, a 공격 판정 프레임, r 후딜레이, box [앞 거리, 높이, 가로, 세로]
const STEEL = ['#4a4e5c', '#a0a6b6', '#eef2fa'];
const WEAPONS = {
  longsword: {
    name: '기사의 장검', kind: '검 + 방패', atk: 40, sS: 1.0, sD: 0.8,
    desc: '균형 잡힌 3연격과 단단한 방패. 방어를 누르는 순간 패링이 돼요.',
    guard: { absorb: 0.88, stab: 0.65, parry: 10 },
    shield: { w: 7, h: 10, col: ['#3a2a22', '#6a3a2a', '#c8a050'] },
    look: { type: 'sword', len: 15, w: 1.5, col: STEEL, gold: '#a08040' }, trail: '#dfe6ff',
    light: [
      { anim: 'slash', a0: -100, a1: 40, s: 9, a: 4, r: 14, dmg: 1, poise: 14, stam: 14, box: [2, -30, 26, 32], lunge: 2 },
      { anim: 'upslash', a0: 50, a1: -95, s: 8, a: 4, r: 14, dmg: 1.05, poise: 14, stam: 14, box: [2, -36, 26, 36], lunge: 2 },
      { anim: 'thrust', a0: -5, a1: -5, s: 11, a: 5, r: 16, dmg: 1.3, poise: 18, stam: 16, box: [4, -22, 30, 12], lunge: 3.5 },
    ],
    heavy: { anim: 'overhead', a0: -130, a1: 60, s: 20, a: 5, r: 20, dmg: 2.0, poise: 40, stam: 26, box: [2, -40, 30, 40], lunge: 2, charge: true },
    air: { anim: 'slash', a0: -90, a1: 70, s: 5, a: 6, r: 10, dmg: 1.1, poise: 12, stam: 12, box: [-2, -32, 28, 38] },
    skill: { name: '방패 강타', desc: '방패를 앞세워 돌진해 적의 자세를 크게 무너뜨려요.', anim: 'bash', a0: 0, a1: 0, s: 10, a: 8, r: 16, dmg: 0.7, poise: 75, stam: 28, lunge: 5, hyper: true, box: [0, -28, 22, 28] },
  },
  greatsword: {
    name: '처형인의 대검', kind: '대검', atk: 74, sS: 1.4, sD: 0.4,
    desc: '느리지만 한 방이 무거워요. 휘두르는 동안은 맞아도 움찔하지 않아요.',
    guard: { absorb: 0.62, stab: 0.45, parry: 0 },
    look: { type: 'greatsword', len: 25, w: 2.6, guard: 5, col: ['#3e3a40', '#8c8890', '#d8d4dc'], gold: '#6a5a4a' }, trail: '#ffffff',
    light: [
      { anim: 'slash', a0: -120, a1: 50, s: 17, a: 6, r: 22, dmg: 1, poise: 32, stam: 24, box: [0, -42, 42, 44], lunge: 2.5, hyper: true, heavy: 1 },
      { anim: 'upslash', a0: 60, a1: -115, s: 15, a: 6, r: 24, dmg: 1.05, poise: 32, stam: 24, box: [0, -50, 40, 50], lunge: 2, hyper: true, heavy: 1 },
    ],
    heavy: { anim: 'overhead', a0: -150, a1: 70, s: 28, a: 6, r: 28, dmg: 2.3, poise: 70, stam: 38, box: [0, -52, 46, 54], lunge: 3, charge: true, hyper: true, shake: 4, heavy: 1 },
    air: { anim: 'overhead', a0: -120, a1: 80, s: 8, a: 8, r: 16, dmg: 1.4, poise: 30, stam: 20, box: [-2, -34, 36, 40], heavy: 1 },
    skill: { name: '회전 베기', desc: '대검을 크게 두 바퀴 휘둘러 주변을 모두 베어요.', anim: 'spin', a0: -180, a1: 540, s: 12, a: 18, r: 22, dmg: 1.15, hits: 2, poise: 30, stam: 34, box: [-38, -40, 76, 42], hyper: true, lunge: 1.5, heavy: 1 },
  },
  daggers: {
    name: '그림자 쌍단검', kind: '쌍단검', atk: 22, sS: 0.4, sD: 1.5, dual: true, rollMul: 0.7, critMul: 1.5,
    desc: '아주 빠른 4연격. 방어는 못 하지만 패링이 넉넉하고, 구르기가 가벼워요.',
    guard: { absorb: 0, stab: 0, parry: 13, parryOnly: true },
    look: { type: 'dagger', len: 8, w: 1, guard: 2, col: ['#2a2a3a', '#7a7a9a', '#d0d0f0'], gold: '#5a4a6a' }, trail: '#b8b0ff',
    light: [
      { anim: 'slash', a0: -70, a1: 40, s: 5, a: 3, r: 9, dmg: 1, poise: 6, stam: 9, box: [2, -28, 18, 28], lunge: 1.5 },
      { anim: 'upslash', a0: 40, a1: -80, s: 4, a: 3, r: 9, dmg: 1, poise: 6, stam: 9, box: [2, -30, 18, 30], lunge: 1.5 },
      { anim: 'slash', a0: -60, a1: 50, s: 4, a: 3, r: 9, dmg: 1.05, poise: 6, stam: 9, box: [2, -28, 18, 28], lunge: 1.5 },
      { anim: 'thrust', a0: 0, a1: 0, s: 6, a: 4, r: 14, dmg: 1.4, poise: 10, stam: 11, box: [4, -22, 22, 12], lunge: 3 },
    ],
    heavy: { anim: 'thrust', a0: 0, a1: 0, s: 10, a: 4, r: 16, dmg: 1.9, poise: 16, stam: 18, box: [4, -24, 24, 14], lunge: 5 },
    air: { anim: 'slash', a0: -80, a1: 70, s: 3, a: 5, r: 8, dmg: 1, poise: 6, stam: 9, box: [-2, -30, 22, 34] },
    skill: { name: '질풍 베기', desc: '바람처럼 적을 꿰뚫고 지나가요. 지나가는 동안은 무적이에요.', anim: 'dash', a0: 10, a1: 10, s: 4, a: 10, r: 14, dmg: 1.6, poise: 10, stam: 24, lunge: 9, iframes: true, box: [-6, -26, 22, 26] },
  },
  halberd: {
    name: '파수꾼의 미늘창', kind: '미늘창', atk: 56, sS: 1.1, sD: 1.0, boss: 'warden',
    desc: '녹슨 파수꾼의 창. 길게 닿고, 강공격은 땅을 타고 가는 불꽃을 일으켜요.',
    guard: { absorb: 0.72, stab: 0.55, parry: 0 },
    look: { type: 'halberd', len: 30, col: ['#4a2e22', '#9a6a4a', '#e0a070'], shaft: '#3a2418' }, trail: '#ffb070',
    light: [
      { anim: 'slash', a0: -120, a1: 20, s: 14, a: 5, r: 18, dmg: 1, poise: 24, stam: 20, box: [0, -36, 50, 36], lunge: 1.5, heavy: 0.5 },
      { anim: 'thrust', a0: 5, a1: 5, s: 12, a: 5, r: 18, dmg: 1.15, poise: 20, stam: 18, box: [6, -24, 52, 12], lunge: 3 },
    ],
    heavy: { anim: 'overhead', a0: -130, a1: 50, s: 24, a: 6, r: 26, dmg: 2.0, poise: 50, stam: 32, box: [4, -44, 48, 46], charge: true, wave: { kind: 'fire', spd: 4, h: 14, life: 40, dmg: 0.6 }, heavy: 1 },
    air: { anim: 'overhead', a0: -110, a1: 70, s: 6, a: 7, r: 14, dmg: 1.2, poise: 20, stam: 16, box: [-2, -32, 40, 40] },
    skill: { name: '불꽃 휩쓸기', desc: '불붙은 창을 두 바퀴 돌려 주변을 태워요.', anim: 'spin', a0: -180, a1: 540, s: 14, a: 18, r: 22, dmg: 1.0, hits: 2, poise: 26, stam: 36, box: [-50, -40, 100, 40], hyper: true, fire: true, heavy: 1 },
  },
  staff: {
    name: '늪마녀의 지팡이', kind: '지팡이 (마법)', atk: 38, sS: 0.2, sD: 1.3, boss: 'witch',
    desc: '저주 탄을 쏘는 마법 지팡이. 강공격은 적을 쫓아가는 큰 구슬이에요.',
    guard: { absorb: 0.35, stab: 0.2, parry: 0 },
    look: { type: 'staff', len: 20, gem: '#7aff6a', shaft: '#3a2a1e' }, trail: '#7aff6a',
    light: [
      { anim: 'cast', a0: -40, a1: -10, s: 10, a: 2, r: 14, dmg: 1, poise: 8, stam: 14, proj: { kind: 'curse', spd: 5, r: 4, life: 70 } },
      { anim: 'cast', a0: -40, a1: -10, s: 9, a: 2, r: 14, dmg: 1, poise: 8, stam: 14, proj: { kind: 'curse', spd: 5, r: 4, life: 70 } },
    ],
    heavy: { anim: 'cast', a0: -80, a1: -20, s: 26, a: 2, r: 20, dmg: 2.4, poise: 30, stam: 30, proj: { kind: 'orb', spd: 2.6, r: 7, life: 150, homing: 0.12 } },
    air: { anim: 'cast', a0: -30, a1: 10, s: 8, a: 2, r: 12, dmg: 1, poise: 8, stam: 14, proj: { kind: 'curse', spd: 5, r: 4, life: 60, vy: 1.5 } },
    skill: { name: '가시 덩굴', desc: '앞쪽 땅에서 가시 덩굴이 차례로 솟아올라요.', anim: 'cast', a0: -90, a1: 30, s: 18, a: 2, r: 22, dmg: 1.1, poise: 30, stam: 34, pillars: { kind: 'thorn', n: 5, gap: 26, delay: 8 } },
  },
  claws: {
    name: '짐승 발톱', kind: '발톱', atk: 26, sS: 0.7, sD: 1.3, boss: 'beast', leech: 3,
    desc: '사슬 짐승의 발톱. 5연격이 아주 빠르고, 때릴 때마다 체력이 조금 차요.',
    guard: { absorb: 0, stab: 0, parry: 0 },
    look: { type: 'claw', len: 7, col: ['#3a3440', '#d0c8c0', '#ffffff'], grip: '#4a3a3a' }, trail: '#ff8080', dual: true,
    light: [
      { anim: 'slash', a0: -60, a1: 60, s: 4, a: 3, r: 8, dmg: 1, poise: 8, stam: 8, box: [0, -28, 20, 28], lunge: 2 },
      { anim: 'upslash', a0: 60, a1: -70, s: 4, a: 3, r: 8, dmg: 1, poise: 8, stam: 8, box: [0, -30, 20, 30], lunge: 2 },
      { anim: 'slash', a0: -60, a1: 60, s: 4, a: 3, r: 8, dmg: 1, poise: 8, stam: 8, box: [0, -28, 20, 28], lunge: 2 },
      { anim: 'upslash', a0: 60, a1: -70, s: 4, a: 3, r: 8, dmg: 1, poise: 8, stam: 8, box: [0, -30, 20, 30], lunge: 2 },
      { anim: 'thrust', a0: 0, a1: 0, s: 6, a: 4, r: 14, dmg: 1.4, poise: 14, stam: 10, box: [2, -24, 22, 16], lunge: 4 },
    ],
    heavy: { anim: 'dash', a0: 20, a1: 20, s: 12, a: 8, r: 18, dmg: 2, poise: 30, stam: 26, lunge: 7, box: [0, -28, 24, 28] },
    air: { anim: 'slash', a0: -80, a1: 70, s: 3, a: 5, r: 8, dmg: 1, poise: 8, stam: 8, box: [-2, -30, 22, 34] },
    skill: { name: '광란', desc: '짐승처럼 미친 듯이 할퀴어요. 다섯 번 연달아 맞혀요.', anim: 'frenzy', a0: -60, a1: 60, s: 8, a: 25, r: 20, dmg: 0.55, hits: 5, poise: 10, stam: 40, box: [0, -30, 26, 30], lunge: 1 },
  },
  bellhammer: {
    name: '종지기의 망치', kind: '거대 망치', atk: 84, sS: 1.6, sD: 0.2, boss: 'bell',
    desc: '종을 녹여 만든 망치. 강공격으로 내려치면 충격 고리가 퍼져요.',
    guard: { absorb: 0.7, stab: 0.6, parry: 0 },
    look: { type: 'hammer', len: 20, col: ['#5a3a14', '#a07a30', '#f0d080'], shaft: '#3a2a22' }, trail: '#ffe0a0',
    light: [
      { anim: 'overhead', a0: -120, a1: 60, s: 20, a: 6, r: 24, dmg: 1, poise: 45, stam: 28, box: [0, -40, 36, 42], hyper: true, heavy: 1 },
      { anim: 'slash', a0: -100, a1: 50, s: 18, a: 6, r: 24, dmg: 1, poise: 45, stam: 28, box: [0, -38, 38, 40], hyper: true, heavy: 1 },
    ],
    heavy: { anim: 'overhead', a0: -150, a1: 60, s: 32, a: 6, r: 30, dmg: 2.2, poise: 80, stam: 42, box: [0, -46, 40, 48], charge: true, hyper: true, shake: 5, ring: { r: 46, dmg: 0.5 }, heavy: 1 },
    air: { anim: 'overhead', a0: -120, a1: 80, s: 8, a: 8, r: 18, dmg: 1.5, poise: 40, stam: 22, box: [-2, -34, 34, 40], heavy: 1 },
    skill: { name: '종소리', desc: '땅을 내려쳐 커다란 소리의 고리를 퍼뜨려요.', anim: 'overhead', a0: -150, a1: 60, s: 22, a: 4, r: 26, dmg: 1.4, poise: 40, stam: 40, box: [0, -40, 36, 42], hyper: true, soundRing: true, heavy: 1 },
  },
  kingsword: {
    name: '왕의 검', kind: '왕검', atk: 60, sS: 1.0, sD: 1.1, boss: 'king',
    desc: '무너진 왕의 검. 강공격으로 빛의 초승달을 날려요. 방어 순간 패링도 돼요.',
    guard: { absorb: 0.72, stab: 0.55, parry: 9 },
    look: { type: 'kingsword', len: 21, w: 2, guard: 5, col: ['#5a5060', '#c8c0d8', '#fff8e8'], gold: '#d8b050', rune: '#ffe080' }, trail: '#ffe8a0', glowW: true,
    light: [
      { anim: 'slash', a0: -110, a1: 45, s: 10, a: 4, r: 15, dmg: 1, poise: 18, stam: 16, box: [0, -34, 32, 36], lunge: 2.5 },
      { anim: 'upslash', a0: 55, a1: -100, s: 9, a: 4, r: 15, dmg: 1.05, poise: 18, stam: 16, box: [0, -40, 32, 40], lunge: 2.5 },
      { anim: 'thrust', a0: -4, a1: -4, s: 12, a: 5, r: 18, dmg: 1.35, poise: 22, stam: 18, box: [4, -22, 36, 12], lunge: 4 },
    ],
    heavy: { anim: 'overhead', a0: -140, a1: 60, s: 22, a: 5, r: 22, dmg: 1.9, poise: 40, stam: 30, box: [0, -42, 34, 44], charge: true, lunge: 2, proj: { kind: 'crescent', spd: 5.5, r: 10, life: 50, dmgMul: 0.5 } },
    air: { anim: 'slash', a0: -90, a1: 70, s: 5, a: 6, r: 10, dmg: 1.1, poise: 14, stam: 14, box: [-2, -32, 32, 38] },
    skill: { name: '빛의 기둥', desc: '적이 있는 자리에 빛의 기둥을 세 번 내리꽂아요.', anim: 'cast', a0: -90, a1: -90, s: 20, a: 2, r: 22, dmg: 1.3, poise: 30, stam: 38, pillars: { kind: 'light', n: 3, gap: 0, delay: 16, atTarget: true } },
  },
};
// 직업 무기 2종 (그 직업을 고르면 얻어요)
WEAPONS.katana = {
  name: '검객의 태도', kind: '태도', atk: 46, sS: 0.6, sD: 1.3, cls: 'samurai',
  desc: '얇고 날카로운 태도. 빠른 3연격과 모았다가 앞으로 베어 나가는 발도술.',
  guard: { absorb: 0.5, stab: 0.4, parry: 11 },
  look: { type: 'sword', len: 18, w: 1.2, col: ['#5a5060', '#d8d0e0', '#ffffff'], gold: '#a02030' }, trail: '#ff8aa0',
  light: [
    { anim: 'slash', a0: -90, a1: 40, s: 7, a: 4, r: 12, dmg: 1, poise: 12, stam: 12, box: [2, -30, 26, 32], lunge: 2 },
    { anim: 'upslash', a0: 50, a1: -90, s: 6, a: 4, r: 12, dmg: 1, poise: 12, stam: 12, box: [2, -36, 26, 36], lunge: 2 },
    { anim: 'thrust', a0: -4, a1: -4, s: 9, a: 5, r: 15, dmg: 1.35, poise: 16, stam: 14, box: [4, -22, 32, 12], lunge: 4 },
  ],
  heavy: { anim: 'dash', a0: 10, a1: 10, s: 18, a: 6, r: 20, dmg: 2.3, poise: 35, stam: 26, lunge: 7, box: [0, -28, 30, 28], charge: true },
  air: { anim: 'slash', a0: -90, a1: 70, s: 4, a: 6, r: 10, dmg: 1.1, poise: 12, stam: 12, box: [-2, -32, 28, 38] },
  skill: { name: '발도술', desc: '칼을 뽑으며 번개처럼 베어요. 베는 순간 무적.', anim: 'dash', a0: 10, a1: 10, s: 8, a: 8, r: 16, dmg: 1.8, poise: 20, stam: 26, lunge: 8, iframes: true, box: [-6, -26, 24, 26] },
};
WEAPONS.spear = {
  name: '사냥꾼의 창', kind: '창', atk: 44, sS: 0.7, sD: 1.2, cls: 'huntress',
  desc: '멀리 닿는 사냥용 창. 찌르기가 빠르고, 강공격은 돌진 찌르기예요.',
  guard: { absorb: 0.45, stab: 0.3, parry: 8 },
  look: { type: 'halberd', len: 26, col: ['#3a4a2a', '#c8d8b0', '#ffffff'], shaft: '#5a3a20' }, trail: '#c8f0a0',
  light: [
    { anim: 'thrust', a0: 0, a1: 0, s: 8, a: 4, r: 12, dmg: 1, poise: 12, stam: 13, box: [6, -24, 46, 12], lunge: 2 },
    { anim: 'thrust', a0: -10, a1: -10, s: 7, a: 4, r: 12, dmg: 1, poise: 12, stam: 13, box: [6, -30, 46, 14], lunge: 2 },
    { anim: 'slash', a0: -110, a1: 30, s: 10, a: 5, r: 16, dmg: 1.3, poise: 18, stam: 16, box: [0, -36, 48, 36], lunge: 2 },
  ],
  heavy: { anim: 'thrust', a0: 0, a1: 0, s: 18, a: 6, r: 20, dmg: 2.1, poise: 35, stam: 26, box: [6, -26, 62, 16], lunge: 5, charge: true },
  air: { anim: 'thrust', a0: 40, a1: 40, s: 5, a: 7, r: 10, dmg: 1.2, poise: 14, stam: 12, box: [0, -20, 30, 30] },
  skill: { name: '회전 창술', desc: '창을 크게 두 바퀴 돌려 주변을 쓸어요.', anim: 'spin', a0: -180, a1: 540, s: 10, a: 16, r: 18, dmg: 1, hits: 2, poise: 22, stam: 30, box: [-42, -36, 84, 36] },
};
const WEAPON_ORDER = ['longsword', 'greatsword', 'daggers', 'katana', 'spear', 'halberd', 'staff', 'claws', 'bellhammer', 'kingsword'];
// 보정 등급 글자
function scaleGrade(v) { return v >= 1.5 ? 'S' : v >= 1.2 ? 'A' : v >= 0.9 ? 'B' : v >= 0.6 ? 'C' : v >= 0.3 ? 'D' : 'E'; }
