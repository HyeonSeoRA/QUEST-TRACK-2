'use strict';
// 유물 10종 — 등불 제단에서 2개까지 장착해요. 상점에서 사거나, 보스를 처음 쓰러뜨리면 얻어요.
const RELICS = {
  ember_heart: { name: '잔불 심장', desc: '최대 체력이 15% 늘어나요.', price: 2500, col: '#ff7040' },
  feather: { name: '바람 깃털', desc: '구르기 기력이 35% 줄고, 무적 시간이 조금 길어져요.', price: 2500, col: '#c8e0ff' },
  whetstone: { name: '숫돌', desc: '공격력이 12% 올라요.', price: 3500, col: '#c8c8d8' },
  iron_will: { name: '강철 의지', desc: '받는 피해 12% 감소. 대신 조금 느려져요.', price: 3000, col: '#8a8aa0' },
  blood_vial: { name: '피의 약병', desc: '체력이 30% 아래일 때 공격력이 35% 올라요.', price: 4000, col: '#d02030' },
  mirror: { name: '거울 방패 조각', desc: '패링 판정 시간이 길어져요.', boss: 'warden', col: '#e0e8ff' },
  witch_eye: { name: '마녀의 눈', desc: '치명타 피해가 50% 올라요.', boss: 'witch', col: '#7aff6a' },
  frost_fang: { name: '서리 송곳니', desc: '때릴 때마다 체력 +2, 기력 회복 25% 빨라짐.', boss: 'beast', col: '#8ad0ff' },
  bell_shard: { name: '종 조각', desc: '완벽 회피하면 주변에 소리 고리가 퍼져 적을 때려요.', boss: 'bell', col: '#e0b050' },
  crown_ash: { name: '왕관의 재', desc: '물약 +1, 물약 회복량 20% 증가.', boss: 'king', col: '#f0c060' },
};
const RELIC_ORDER = ['ember_heart', 'feather', 'whetstone', 'iron_will', 'blood_vial', 'mirror', 'witch_eye', 'frost_fang', 'bell_shard', 'crown_ash'];
// 작은 보석 모양 아이콘
function drawRelic(u, x, y, id, s = 1, dim = false) {
  const r = RELICS[id];
  PX.poly(u, [x, y - 6 * s, x + 5 * s, y, x, y + 6 * s, x - 5 * s, y], '#120a10');
  PX.poly(u, [x, y - 5 * s, x + 4 * s, y, x, y + 5 * s, x - 4 * s, y], dim ? '#3a3036' : r.col);
  if (!dim) { PX.poly(u, [x, y - 5 * s, x + 4 * s, y, x, y], 'rgba(255,255,255,0.35)'); PX.rect(u, x - s, y - 3 * s, s, s, '#ffffff'); }
}
// 시련 (켜면 어려워지고 잔불 보상이 늘어요)
const TRIALS = [
  { k: 'venom', name: '맹독의 서약', desc: '받는 피해가 1.5배가 돼요.', bonus: 0.5 },
  { k: 'empty', name: '빈 약병', desc: '물약 없이 싸워요.', bonus: 0.5 },
  { k: 'frenzy', name: '광폭한 적', desc: '보스 체력 1.3배, 움직임 1.15배.', bonus: 0.4 },
];
