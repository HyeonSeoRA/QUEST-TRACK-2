// 강화 카드 — 한 판 도중에 셋 중 하나를 골라 그 판 동안만 쓴다
(function () {
  XS.data.perks = [
    { id: 'twin', name: '쌍둥이 선물', desc: '선물을 하나 더 떨어뜨려요', icon: 'present' },
    { id: 'pierce', name: '꿰뚫는 빛', desc: '빛탄이 방해꾼을 뚫고 지나가요', icon: 'shot' },
    { id: 'spread', name: '세 갈래 빛', desc: '빛탄이 세 방향으로 나가요', icon: 'shot' },
    { id: 'rapid', name: '빛탄 연사', desc: '빛탄을 훨씬 빨리 쏴요', icon: 'shot' },
    { id: 'bigshot', name: '굵은 빛', desc: '빛탄이 더 세져요', icon: 'shot' },
    { id: 'heart', name: '따뜻한 코코아', desc: '체력이 한 칸 늘고 가득 차요', icon: 'heart', again: true },
    { id: 'regen', name: '쿠키 냄새', desc: '25초마다 체력이 한 칸 돌아와요', icon: 'cookie' },
    { id: 'lucky', name: '행운의 별', desc: '얻는 별이 두 배가 돼요', icon: 'star' },
    { id: 'tip', name: '고마운 마음', desc: '배달할 때마다 별을 하나 더 받아요', icon: 'star' },
    { id: 'magnet', name: '큰 자석', desc: '별을 두 배 멀리서 끌어와요', icon: 'pw_magnet' },
    { id: 'wide', name: '넓은 굴뚝', desc: '굴뚝에 훨씬 쉽게 들어가요', icon: 'arrow' },
    { id: 'sticky', name: '끈끈한 연속', desc: '집을 놓쳐도 연속 배달이 안 끊겨요', icon: 'pip' },
    { id: 'bigbell', name: '큰 종', desc: '종이 더 넓게 울리고 두 배 빨리 돌아와요', icon: 'bell' },
    { id: 'quick', name: '빠른 손', desc: '선물을 훨씬 빨리 떨어뜨려요', icon: 'pip' },
    { id: 'swift', name: '순풍', desc: '썰매가 더 빨라져요', icon: 'miniSleigh' },
    { id: 'dashhit', name: '돌진 격파', desc: '질주로 부딪친 방해꾼을 쓰러뜨려요', icon: 'miniSleigh' },
    { id: 'slow', name: '느긋한 밤', desc: '날아오는 탄이 느려져요', icon: 'b_orb' },
    { id: 'spark', name: '기적의 불씨', desc: '기적 게이지가 훨씬 빨리 차요', icon: 'bell' },
    { id: 'bombs', name: '폭죽 꾸러미', desc: '폭죽 폭탄 두 개를 얻어요', icon: 'pw_bomb', again: true },
    { id: 'guard', name: '수호 방패', desc: '방패를 얻고, 깨져도 20초 뒤 다시 생겨요', icon: 'pw_shield' }
  ];

  // 아직 안 가진 카드 중에서 셋을 뽑는다
  XS.rollPerks = function (game) {
    const pool = XS.data.perks.filter(p => p.again || !game.perks[p.id]);
    const out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  };
})();
