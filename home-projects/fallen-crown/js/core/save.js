'use strict';
// 진행 상황을 브라우저에 저장해요
const Save = (() => {
  const KEY = 'fallen-crown-v1';
  const def = () => ({
    embers: 0, level: 1,
    stats: { vit: 10, end: 10, str: 10, dex: 10 },
    flasks: 3,
    weapons: ['longsword', 'greatsword', 'daggers'],
    weapon: 'longsword',
    beaten: {}, best: {}, deaths: {}, tries: {},
    totalDeaths: 0,
    drop: null,           // { boss, x, amount } 쓰러진 자리에 남은 잔불
    settings: { shake: 1, volume: 0.8, music: 0.6 },
    cleared: false,
    relics: [], equip: [], curses: {}, ranks: {}, rushBest: 0, rushClears: 0, cls: 'knight',
  });
  let data = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s) {
        const d = def();
        return Object.assign(d, s, {
          stats: Object.assign(d.stats, s.stats || {}),
          settings: Object.assign(d.settings, s.settings || {}),
        });
      }
    } catch (e) { /* 저장이 깨졌으면 새로 시작 */ }
    return def();
  }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 저장 불가 */ } }
  return {
    get d() { return data; },
    write,
    reset() { data = def(); write(); },
    has() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } },
  };
})();
