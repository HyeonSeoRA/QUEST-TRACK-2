// 저장 — 브라우저(localStorage)에 자동으로 남긴다
(function () {
  const KEY = 'starlight-sleigh-save-v1';

  function fresh() {
    return {
      stars: 0,                 // 상점에서 쓰는 별
      stages: {},               // { 스테이지번호: { cleared, rank, best, combo } }
      upgrades: {},             // { 강화id: 단계 }
      ach: {},                  // { 업적id: true }
      stats: { delivered: 0, perfect: 0, kills: 0, snowmen: 0, plays: 0, endlessBest: 0, endlessDist: 0, miniBest: 0 },
      settings: { music: 0.7, sfx: 0.8, shake: true, guide: true, fx: true, autoFull: true, diff: 0, diffV: 3 },
      sleigh: 'classic', pet: 'none', owned: { classic: true, none: true },
      seenEnding: false, seenEnding2: false,
      seen: {},                 // 도감: 만난 방해꾼과 보스 수
      medals: {},               // { 스테이지번호: [메달1, 메달2, 메달3] }
      updatedAt: 0
    };
  }

  // 난이도: 방해꾼 간격, 배달 목표, 체력, 보스 체력, 별 보상이 달라진다
  XS.DIFF = [
  // enemy: 방해꾼 간격 배수 / quota: 배달 목표 더하기 / hp: 하트 더하기 / boss: 보스 체력 배수
  // bullet: 탄 속도 배수 / hazard: 장애물 나올 확률 배수 / revive: 쓰러져도 다시 일어나는 횟수 / star: 별 보상 배수
    { name: '쉬움', enemy: 1.1, quota: 0, hp: 0, boss: 1, star: 1, bullet: 0.95, hazard: 1, revive: 0 },
    { name: '보통', enemy: 0.9, quota: 0.05, hp: 0, boss: 1.25, star: 1.3, bullet: 1.05, hazard: 1.15, revive: 0 },
    { name: '어려움', enemy: 0.72, quota: 0.1, hp: 0, boss: 1.5, star: 1.7, bullet: 1.18, hazard: 1.3, revive: 0 }
  ];
  XS.dif = () => XS.DIFF[XS.save.data.settings.diff] || XS.DIFF[1];

  const S = XS.save = {
    data: fresh(),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw), f = fresh();
          S.data = Object.assign(f, d);
          S.data.stats = Object.assign(fresh().stats, d.stats || {});
          S.data.settings = Object.assign(fresh().settings, d.settings || {});
          S.data.owned = Object.assign(fresh().owned, d.owned || {});
          // 난이도 체계를 새로 맞췄으니 예전 저장은 한 번만 '쉬움' 으로 돌린다
          if (!d.settings || d.settings.diffV !== 3) { S.data.settings.diff = 0; S.data.settings.diffV = 3; }
        }
      } catch (e) { S.data = fresh(); }
    },
    commit() {
      S.data.updatedAt = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { /* 저장을 못 해도 게임은 계속 */ }
    },
    reset() {
      const keep = S.data.settings;
      S.data = fresh();
      S.data.settings = keep;
      S.commit();
    },
    stage(id) { return S.data.stages[id] || { cleared: false, rank: 0, best: 0, combo: 0 }; },
    unlocked(id) { return id <= 1 || S.stage(id - 1).cleared; },
    hasAny() { return Object.keys(S.data.stages).length > 0 || S.data.stars > 0; }
  };
})();
