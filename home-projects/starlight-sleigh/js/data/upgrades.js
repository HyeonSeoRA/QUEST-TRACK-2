// 상점 강화 — 별을 모아 썰매를 키운다
(function () {
  XS.data.upgrades = [
    { id: 'hp', name: '튼튼한 썰매', desc: '체력 하트가 한 칸 늘어요', icon: 'heart', cost: [60, 150, 280] },
    { id: 'reload', name: '요정의 포장술', desc: '선물을 더 빨리 떨어뜨려요', icon: 'present', cost: [40, 100, 200] },
    { id: 'nose', name: '반짝 코', desc: '루돌프의 빛탄이 더 세고 빨라져요', icon: 'shot', cost: [50, 120, 240] },
    { id: 'magnet', name: '별 자석', desc: '별을 더 멀리서 끌어와요', icon: 'pw_magnet', cost: [30, 80, 160] },
    { id: 'miracle', name: '기적의 종', desc: '기적 게이지가 빨리 차요', icon: 'bell', cost: [50, 120, 220] },
    { id: 'dash', name: '바람 고삐', desc: '질주를 더 자주 쓸 수 있어요', icon: 'miniSleigh', cost: [40, 90, 180] },
    { id: 'bell', name: '맑은 종', desc: '종을 더 자주 울릴 수 있어요', icon: 'bell', cost: [60, 140, 260] },
    { id: 'bomb', name: '폭죽 창고', desc: '폭죽 폭탄을 하나 더 들고 출발해요', icon: 'pw_bomb', cost: [150, 350] },
    { id: 'cookie', name: '쿠키 굽는 요정', desc: '체력을 채워 주는 쿠키가 더 자주 나와요', icon: 'cookie', cost: [50, 120, 220] }
  ];
  XS.upLv = id => XS.save.data.upgrades[id] || 0;
  XS.upMax = u => u.cost.length;
})();
