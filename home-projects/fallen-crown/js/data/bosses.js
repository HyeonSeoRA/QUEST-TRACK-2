'use strict';
// 보스 정보 — 이름, 체력, 보상, 이야기
const BOSSES = [
  {
    id: 'warden', name: '녹슨 파수꾼', title: '무너진 성문의 문지기', arena: 'gate', music: 'warden',
    hp: 1500, poise: 150, reward: 3000, weapon: 'halberd', need: [],
    lore: '왕관이 무너진 밤에도 성문을 떠나지 않은 기사. 갑옷은 녹슬었지만 대검은 아직 무겁다. 몸이 상하면 검에 불길이 깃든다. 성문 창고에는 그가 쓰던 미늘창이 남아 있다.',
    tip: '느리지만 한 방이 커요. 머리 위에 노란 이름표가 뜨면 패링, 빨간 이름표는 굴러서 피하세요.',
  },
  {
    id: 'witch', name: '늪마녀 모르가', title: '썩은 늪의 주인', arena: 'swamp', music: 'witch',
    hp: 1250, poise: 90, reward: 4500, weapon: 'staff', need: ['warden'],
    lore: '왕실의 약초사였던 여자. 왕관 조각을 삼킨 뒤 늪과 하나가 되었다. 순간이동과 분신으로 사냥감을 홀린다.',
    tip: '멀리 있으면 마법이 쏟아져요. 붙어서 때리고, 땅이 초록색으로 빛나면 피하세요.',
  },
  {
    id: 'beast', name: '사슬 벌레 그롬', title: '얼어붙은 협곡의 죄수', arena: 'canyon', music: 'beast',
    hp: 1750, poise: 160, reward: 5000, weapon: 'claws', need: ['warden'],
    lore: '왕이 얼어붙은 협곡에 사슬로 묶어 둔 거대한 서리 벌레. 땅속을 파고 다니며 얼음 덩어리를 뱉는다. 사슬이 끊어지면 서리 숨을 토해 낸다. 짐승이라 패링은 통하지 않는다.',
    tip: '땅이 갈라지며 얼음 조각이 튀면 벌레가 그 아래에서 솟아올라요. 계속 움직이세요.',
  },
  {
    id: 'bell', name: '종지기', title: '폭풍 종탑의 파수', arena: 'tower', music: 'bell',
    hp: 1750, poise: 140, reward: 6000, weapon: 'bellhammer', need: ['warden'],
    lore: '종탑 꼭대기에서 왕의 죽음을 알리는 종을 지키는 거대한 박쥐. 발톱에 쇠사슬로 큰 종을 매달고 날아다닌다. 종이 울리면 소리가 칼날이 된다.',
    tip: '종소리 고리는 점프로 못 피해요. 고리가 닿는 순간에 맞춰 구르세요.',
  },
  {
    id: 'king', name: '무너진 왕 아우렐', title: '왕좌의 마지막 주인', arena: 'throne', music: 'king',
    hp: 2600, poise: 200, reward: 12000, weapon: 'kingsword', need: ['witch', 'beast', 'bell'],
    lore: '스스로 왕관을 깨뜨린 왕. 네 조각을 모아 온 자를 왕좌에서 기다린다. 빛을 잃으면 어둠이 그를 삼킨다.',
    tip: '공격을 일부러 늦게 휘둘러요. 너무 일찍 구르지 마세요. 반격 자세일 때는 때리지 마세요.',
  },
];
const DUMMY_DEF = {
  id: 'dummy', name: '수련용 허수아비', title: '무기를 시험해 보는 곳', arena: 'yard', music: 'dummy',
  hp: 99999, poise: 60, reward: 0, need: [],
};
const BOSS_CLASS = {};
function bossById(id) { return id === 'dummy' ? DUMMY_DEF : BOSSES.find(b => b.id === id); }
function bossUnlocked(b) { return b.need.every(n => Save.d.beaten[n]); }

// 기준 시간(초, 등급 계산용), 2페이즈 이름, 처음 쓰러뜨리면 주는 유물
const BOSS_EXTRA = {
  warden: { par: 100, p2: '불꽃이 깃든 파수꾼', relic: 'mirror' },
  witch: { par: 110, p2: '늪의 진노', relic: 'witch_eye' },
  beast: { par: 120, p2: '사슬이 끊어졌다', relic: 'frost_fang' },
  bell: { par: 120, p2: '폭풍이 울린다', relic: 'bell_shard' },
  king: { par: 170, p2: '어둠에 삼켜진 왕', relic: 'crown_ash' },
};
BOSSES.forEach(b => Object.assign(b, BOSS_EXTRA[b.id]));
const RUSH = ['warden', 'witch', 'beast', 'bell', 'king'];
const RANK_COL = { S: '#ffd84a', A: '#f0a050', B: '#a8c8e8', C: '#a8a098', D: '#8a7070' };
