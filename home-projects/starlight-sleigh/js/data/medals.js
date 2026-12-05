// 도전 메달 — 스테이지마다 셋. 처음 따면 별을 준다
(function () {
  XS.medals = function (id) {
    const perfect = Math.min(14, 5 + id), combo = Math.min(20, 7 + id);
    return [
      { name: '한 번 이하로 맞기', test: st => st.hits <= 1 },
      { name: '완벽 배달 ' + perfect + '번', test: st => st.perfect >= perfect },
      { name: combo + '연속 배달', test: st => st.maxCombo >= combo }
    ];
  };
  XS.medalCount = function () {
    let n = 0;
    const m = XS.save.data.medals;
    for (const k in m) n += m[k].filter(Boolean).length;
    return n;
  };
})();
