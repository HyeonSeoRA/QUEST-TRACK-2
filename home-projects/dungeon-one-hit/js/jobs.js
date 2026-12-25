/* 직업, 전직 퀘스트, 상점 — 숫자와 글만 모아 둔 곳이에요 */
'use strict';

// 직업이 주는 능력치 (곱하기는 1 이 기본, 더하기는 0 이 기본)
const BASE_MODS = {
  hp: 0, dmg: 1, spd: 1, atkSpd: 1, dashCd: 1, crit: 0, critMul: 2, taken: 1, coin: 1, cdr: 1,
  killHeal: 0, burn: false, fireWave: false, holyWave: false, darkStrike: false, bullets: false, stealth: false
};

const JOBS = {
  warrior: {
    id: 'warrior', name: '전사', tier: 0, color: '#cfd8ee', skills: ['whirl'],
    tag: '균형 잡힌 모험가',
    desc: '튼튼한 몸으로 칼을 휘두르는 기본 직업. 3연타와 회전 베기를 써요.',
    mods: {}
  },
  // ── 1차 ──
  knight: {
    id: 'knight', name: '기사', tier: 1, parent: 'warrior', color: '#8ab4ff', skills: ['guard', 'bash'],
    tag: '방패를 든 수호자', fee: { gold: 100, gems: 2 },
    desc: '체력이 늘고, 방패를 들어 앞에서 오는 공격을 막아요. 방패 돌진으로 적을 기절시켜요.',
    mods: { hp: 1, dmg: 0.95 }
  },
  mage: {
    id: 'mage', name: '배틀메이지', tier: 1, parent: 'warrior', color: '#ff9a5a', skills: ['fireball', 'arcaneBeam'],
    tag: '마법을 두른 검사', fee: { gold: 100, gems: 2 },
    desc: '칼에 마력을 실어요. 3연타 마지막에 불꽃 파도가 나가고, 화염구와 마력 광선을 쏴요.',
    mods: { fireWave: true }
  },
  rogue: {
    id: 'rogue', name: '도적', tier: 1, parent: 'warrior', color: '#9be08a', skills: ['daggers', 'flurry'],
    tag: '빠르고 가벼운 칼잡이', fee: { gold: 100, gems: 2 },
    desc: '공격이 빠르고 대쉬를 자주 써요. 가끔 치명타가 터지고, 단검을 던져요.',
    mods: { atkSpd: 1.3, dmg: 0.85, dashCd: 0.6, crit: 0.15 }
  },
  // ── 2차: 기사 ──
  holy: {
    id: 'holy', name: '성기사', tier: 2, parent: 'knight', color: '#ffe9a0', skills: ['smite', 'mend'],
    tag: '신성 마법과 함께 싸우는 기사', fee: { gold: 300, gems: 5 },
    desc: '칼에 신성한 힘이 깃들어요. 3연타 마지막에 빛의 파도가 나가고, 적을 쓰러뜨리면 가끔 몸이 회복돼요. 빛의 강타와 치유의 빛을 써요.',
    mods: { hp: 1, dmg: 1.1, holyWave: true, killHeal: 0.3 }
  },
  paladin: {
    id: 'paladin', name: '팔라딘', tier: 2, parent: 'knight', color: '#7fb0ff', skills: ['guard', 'aegis'],
    tag: '탱킹 + 딜링, 탱킹이 더 강한 방패 전사', fee: { gold: 300, gems: 5 },
    desc: '받는 피해가 절반이고 체력이 크게 늘어요. 방패로 막으면 충격파로 반격하고, 수호의 방벽으로 잠깐 무적이 돼요.',
    mods: { hp: 2, dmg: 1.0, taken: 0.5 }
  },
  // ── 2차: 배틀메이지 ──
  flame: {
    id: 'flame', name: '화염 마검사', tier: 2, parent: 'mage', color: '#ff6a3a', skills: ['flameSlash', 'inferno'],
    tag: '불꽃 검을 휘두르는 근접 마법사', fee: { gold: 300, gems: 5 },
    desc: '모든 공격에 불이 붙어 적이 계속 타요. 불꽃 돌진 베기와 폭염으로 가까이서 터뜨려요.',
    mods: { hp: 1, dmg: 1.15, burn: true, fireWave: true }
  },
  storm: {
    id: 'storm', name: '암뇌 마도사', tier: 2, parent: 'mage', color: '#b08cff', skills: ['darkStorm', 'stormBeam'],
    tag: '어둠의 번개를 부르는 원거리 마법사', fee: { gold: 300, gems: 5 },
    desc: '체력이 낮은 대신 기술을 자주 써요. 3연타 마지막에 번개가 떨어지고, 암흑 폭풍과 뇌광포로 멀리서 쓸어 버려요.',
    mods: { hp: -1, dmg: 1.0, cdr: 0.72, darkStrike: true }
  },
  // ── 2차: 도적 ──
  assassin: {
    id: 'assassin', name: '암살자', tier: 2, parent: 'rogue', color: '#d58cff', skills: ['shadowStep', 'bloodDance'],
    tag: '그림자처럼 파고드는 근접 폭딜', fee: { gold: 300, gems: 5 },
    desc: '치명타가 자주 터지고, 대쉬 직후 첫 공격이 더 아파요. 그림자 걸음으로 적 뒤로 순간이동해요.',
    mods: { hp: -1, atkSpd: 1.35, dmg: 0.9, dashCd: 0.5, crit: 0.3, critMul: 2.4, stealth: true }
  },
  hunter: {
    id: 'hunter', name: '사냥꾼', tier: 2, parent: 'rogue', color: '#e0c060', skills: ['rapid', 'pierceShot'],
    tag: '멀리서 쏘는 속사 명수', fee: { gold: 300, gems: 5 },
    desc: '공격할 때마다 총알이 함께 나가요. 속사로 한 방향에 총알을 쏟아붓고, 관통탄으로 일렬로 꿰뚫어요.',
    mods: { atkSpd: 1.2, dmg: 0.9, dashCd: 0.65, crit: 0.1, bullets: true }
  }
};
const JOB_CHILDREN = { warrior: ['knight', 'mage', 'rogue'], knight: ['holy', 'paladin'], mage: ['flame', 'storm'], rogue: ['assassin', 'hunter'] };

// ── 전직 퀘스트: 목표 직업마다 하나 (여러 목표 가능) ──
const QUEST_DEFS = {
  knight:   { title: '방패를 꺾는 자', text: '방패 해골을 8마리 쓰러뜨려 방패 다루는 법을 익히세요.', goals: [{ stat: 'kill.shield', n: 8, label: '방패 해골 처치' }] },
  mage:     { title: '마력의 근원', text: '유령 8마리를 쓰러뜨려 흩어진 마력을 모으세요.', goals: [{ stat: 'kill.ghost', n: 8, label: '유령 처치' }] },
  rogue:    { title: '첫 번째 수확', text: '던전에서 코인 100개를 모아 오세요.', goals: [{ stat: 'coin', n: 100, label: '코인 모으기' }] },
  holy:     { title: '타락을 씻는 빛', text: '타락한 천사를 쓰러뜨리고, 쉼터의 제단에서 두 번 기도하세요.', goals: [{ stat: 'kill.angel', n: 1, label: '타락한 천사 처치' }, { stat: 'altar', n: 2, label: '제단에서 기도' }] },
  paladin:  { title: '흔들리지 않는 벽', text: '방패로 적의 공격을 20번 막아 내세요.', goals: [{ stat: 'guard', n: 20, label: '공격 막기' }] },
  flame:    { title: '불씨를 키우는 검', text: '날아오는 불꽃탄을 칼로 10번 쳐내고, 유령 10마리를 쓰러뜨리세요.', goals: [{ stat: 'deflect', n: 10, label: '불꽃탄 쳐내기' }, { stat: 'kill.ghost', n: 10, label: '유령 처치' }] },
  storm:    { title: '번개의 부름', text: '유령 20마리를 쓰러뜨리고, 타락한 천사를 1번 쓰러뜨리세요.', goals: [{ stat: 'kill.ghost', n: 20, label: '유령 처치' }, { stat: 'kill.angel', n: 1, label: '타락한 천사 처치' }] },
  assassin: { title: '닿지 않는 그림자', text: '대쉬로 적의 공격을 15번 피하세요.', goals: [{ stat: 'dodge', n: 15, label: '대쉬로 피하기' }] },
  hunter:   { title: '백발백중', text: '원거리 기술로 적 40마리를 쓰러뜨리세요.', goals: [{ stat: 'ranged', n: 40, label: '원거리 처치' }] }
};

const Quests = {
  get q() { return Save.data.quest; },
  active() { return this.q.id; },
  accept(id) { Save.data.quest = { id, prog: {}, notified: false }; Save.save(); },
  abandon() { Save.data.quest = { id: null, prog: {}, notified: false }; Save.save(); },
  progress(id) {
    const d = QUEST_DEFS[id], p = this.q.id === id ? this.q.prog : {};
    return d.goals.map((g) => ({ label: g.label, n: g.n, have: Math.min(g.n, p[g.stat] || 0) }));
  },
  done(id) { return this.q.id === id && this.progress(id).every((g) => g.have >= g.n); },
  // 던전에서 일이 벌어질 때마다 알려 줘요
  add(stat, n) {
    const q = this.q;
    if (!q.id) return;
    const d = QUEST_DEFS[q.id];
    if (!d.goals.some((g) => g.stat === stat)) return;
    q.prog[stat] = (q.prog[stat] || 0) + (n || 1);
    if (!q.notified && this.done(q.id)) {
      q.notified = true;
      if (typeof Game !== 'undefined') Game.toast('퀘스트 완료! 마을의 교관에게 가 보세요', '#ffe9a0');
    }
  }
};

// ── 전직 ──
const Jobs = {
  cur() { return JOBS[Save.data.job] || JOBS.warrior; },
  canChange(id) {
    const j = JOBS[id], cur = this.cur();
    if (!j || j.parent !== cur.id) return { ok: false, why: '지금 직업에서 갈 수 없어요' };
    if (!Quests.done(id)) return { ok: false, why: '퀘스트를 먼저 끝내야 해요' };
    if (Save.data.gold < j.fee.gold) return { ok: false, why: '골드가 모자라요' };
    if (Save.data.gems < j.fee.gems) return { ok: false, why: '보석이 모자라요' };
    return { ok: true };
  },
  change(id) {
    const c = this.canChange(id);
    if (!c.ok) return c;
    const j = JOBS[id];
    Save.data.gold -= j.fee.gold; Save.data.gems -= j.fee.gems;
    Save.data.job = id;
    if (Save.data.jobs.indexOf(id) < 0) Save.data.jobs.push(id);
    Quests.abandon();
    Save.save();
    return { ok: true };
  }
};

// ── 상점 ──
const SHOP_ITEMS = [
  { id: 'hp', name: '강철 흉갑', desc: '최대 체력 +1 (던전마다)', max: 3, price: [60, 120, 220], icon: 'armor' },
  { id: 'atk', name: '날 선 숫돌', desc: '공격력 +10%', max: 3, price: [50, 110, 200], icon: 'sword' },
  { id: 'boot', name: '바람 장화', desc: '이동 +5%, 대쉬 재사용 −10%', max: 3, price: [50, 100, 180], icon: 'boot' },
  { id: 'luck', name: '행운의 부적', desc: '코인을 20% 더 줍는 행운', max: 2, price: [70, 160], icon: 'charm' },
  { id: 'potion', name: '회복약', desc: 'R 키로 체력 2칸 회복 (최대 5개)', potion: true, price: [30], icon: 'potion' }
];
const Shop = {
  level(it) { return it.potion ? Save.data.potions : Save.data.up[it.id]; },
  maxed(it) { return it.potion ? Save.data.potions >= 5 : Save.data.up[it.id] >= it.max; },
  price(it) { return it.potion ? it.price[0] : it.price[Math.min(Save.data.up[it.id], it.max - 1)]; },
  buy(it) {
    if (this.maxed(it)) return { ok: false, why: it.potion ? '더 들 수 없어요' : '이미 최대예요' };
    const p = this.price(it);
    if (Save.data.gold < p) return { ok: false, why: '골드가 모자라요' };
    Save.data.gold -= p;
    if (it.potion) Save.data.potions++; else Save.data.up[it.id]++;
    Save.save();
    return { ok: true };
  }
};

// 지금 직업 + 상점 강화로 영웅의 능력치를 만들어요
function buildMods() {
  const m = Object.assign({}, BASE_MODS, Jobs.cur().mods);
  const up = Save.data.up;
  m.hp += up.hp;
  m.dmg *= 1 + 0.1 * up.atk;
  m.spd *= 1 + 0.05 * up.boot;
  m.dashCd *= 1 - 0.1 * up.boot;
  m.coin += 0.2 * up.luck;
  return m;
}
