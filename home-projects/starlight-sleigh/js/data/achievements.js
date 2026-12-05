// 업적 — 달성하면 화면 위에 알림이 뜬다
(function () {
  const sv = () => XS.save.data;
  XS.data.achievements = [
    { id: 'first', name: '첫 배달', desc: '선물을 처음으로 배달하기', test: r => sv().stats.delivered >= 1 },
    { id: 'd100', name: '부지런한 산타', desc: '선물을 모두 100개 배달하기', test: r => sv().stats.delivered >= 100 },
    { id: 'd500', name: '전설의 배달부', desc: '선물을 모두 500개 배달하기', test: r => sv().stats.delivered >= 500 },
    { id: 'combo15', name: '굴뚝 명사수', desc: '한 번에 15연속 배달하기', test: r => r && r.stats.maxCombo >= 15 },
    { id: 'perfect10', name: '한가운데 쏙', desc: '한 스테이지에서 완벽 배달 10번', test: r => r && r.stats.perfect >= 10 },
    { id: 'nohit', name: '털끝 하나 안 다침', desc: '한 번도 맞지 않고 스테이지 끝내기', test: r => r && r.cleared && !r.endless && r.stats.hits === 0 },
    { id: 'all', name: '빠짐없이', desc: '한 스테이지의 선물을 전부 배달하기', test: r => r && r.cleared && !r.endless && r.stats.delivered >= r.stats.total },
    { id: 'snowman', name: '눈사람 볼링', desc: '선물로 눈사람 10개 쓰러뜨리기', test: r => sv().stats.snowmen >= 10 },
    { id: 'crow', name: '까마귀 왕관', desc: '까악 대왕 물리치기', test: r => XS.save.stage(2).cleared },
    { id: 'golem', name: '녹아내린 거인', desc: '눈거인 블리자 물리치기', test: r => XS.save.stage(4).cleared },
    { id: 'frost', name: '크리스마스를 지킨 밤', desc: '서리 왕자 잭과 화해하기', test: r => XS.save.stage(6).cleared },
    { id: 'star3', name: '별 셋 수집가', desc: '모든 스테이지에서 별 셋 받기', test: r => XS.data.stages.every(s => XS.save.stage(s.id).rank >= 3) },
    { id: 'shop', name: '최고의 썰매', desc: '모든 강화를 끝까지 올리기', test: r => XS.data.upgrades.every(u => XS.upLv(u.id) >= XS.upMax(u)) },
    { id: 'd1000', name: '산타의 전설', desc: '선물을 모두 1,000개 배달하기', test: r => sv().stats.delivered >= 1000 },
    { id: 'robot', name: '멈춘 태엽', desc: '장난감 대장 틱톡 물리치기', test: r => XS.save.stage(9).cleared },
    { id: 'shadow', name: '진짜 산타', desc: '그림자 썰매 물리치기', test: r => XS.save.stage(12).cleared },
    { id: 'part2', name: '지구 한 바퀴', desc: '2부의 스테이지를 모두 끝내기', test: r => [7, 8, 9, 10, 11, 12].every(i => XS.save.stage(i).cleared) },
    { id: 'rush', name: '우두머리 사냥꾼', desc: '보스 러시를 끝까지 해내기', test: r => XS.save.stage(-1).cleared },
    { id: 'medal10', name: '메달 수집가', desc: '도전 메달 10개 모으기', test: r => XS.medalCount() >= 10 },
    { id: 'medal30', name: '메달 박사', desc: '도전 메달 30개 모으기', test: r => XS.medalCount() >= 30 },
    { id: 'codex', name: '도감 완성', desc: '도감을 모두 채우기', test: r => XS.data.codex.every(e => sv().seen[e.id] > 0) },
    { id: 'garage', name: '썰매 부자', desc: '썰매를 모두 모으기', test: r => XS.data.sleighs.every(s => sv().owned[s.id]) },
    { id: 'friends', name: '모두 친구', desc: '동료를 모두 모으기', test: r => XS.data.pets.every(s => sv().owned[s.id]) },
    { id: 'mini', name: '골짜기의 바람', desc: '미니게임 얼음 골짜기에서 3,000점 넘기', test: r => sv().stats.miniBest >= 3000 },
    { id: 'endless', name: '밤을 달리는 썰매', desc: '끝없는 밤에서 3,000m 날기', test: r => sv().stats.endlessDist >= 3000 }
  ];

  XS.ach = {
    // run: 방금 끝난 판의 결과 (없어도 됨). 새로 달성한 업적 목록을 돌려준다
    check(run) {
      const got = [];
      for (const a of XS.data.achievements) {
        if (sv().ach[a.id]) continue;
        let ok = false;
        try { ok = a.test(run); } catch (e) { ok = false; }
        if (ok) { sv().ach[a.id] = true; got.push(a); XS.toast('업적 달성!', a.name); }
      }
      if (got.length) XS.save.commit();
      return got;
    },
    count() { return XS.data.achievements.filter(a => sv().ach[a.id]).length; }
  };
})();
