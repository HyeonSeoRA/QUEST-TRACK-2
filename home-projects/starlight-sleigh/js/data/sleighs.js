// 고를 수 있는 썰매와 동료
(function () {
  const sleighs = XS.data.sleighs = [
    { id: 'classic', name: '클래식 썰매', desc: '무엇이든 고르게 잘하는 산타의 오랜 썰매', cost: 0 },
    { id: 'comet', name: '혜성 썰매', desc: '아주 빠르고 질주가 두 배 빨리 돌아와요. 대신 체력이 한 칸 적어요', cost: 300, hp: -1, speed: 1.25, dash: 0.5, pal: { r: '#2c80c2', R: '#243262', y: '#c4ecff' } },
    { id: 'bear', name: '곰돌이 썰매', desc: '튼튼해서 체력이 두 칸 많아요. 대신 조금 느려요', cost: 300, hp: 2, speed: 0.86, pal: { r: '#8c5c3c', R: '#5a3626' } },
    { id: 'ice', name: '얼음 썰매', desc: '방패를 두르고 출발하고, 종을 훨씬 자주 울려요', cost: 450, shield: true, bell: 0.55, pal: { r: '#84c8f0', R: '#2c80c2', y: '#ffffff' } },
    { id: 'rocket', name: '로켓 썰매', desc: '빛탄을 아주 빨리 쏘고 날쌔요. 대신 체력이 한 칸 적어요', cost: 500, hp: -1, speed: 1.15, shot: 0.6, pal: { r: '#7c8498', R: '#474c62', y: '#ff5a4a' } },
    { id: 'elf', name: '요정 썰매', desc: '선물을 두 개씩 떨어뜨리고 기적 게이지가 빨리 차요', cost: 600, double: true, gauge: 1.3, pal: { r: '#35a862', R: '#1d6e48' } },
    { id: 'gold', name: '황금 썰매', desc: '얻는 별이 1.5배가 돼요', cost: 900, star: 1.5, pal: { r: '#ffd44f', R: '#dd962a', y: '#ffffff' } }
  ];
  const pets = XS.data.pets = [
    { id: 'none', name: '혼자 가기', desc: '동료 없이 날아요', cost: 0 },
    { id: 'snowbud', name: '꼬마 눈사람', desc: '가까운 방해꾼에게 스스로 눈덩이를 쏴요', cost: 250 },
    { id: 'penguin', name: '아기 펭귄', desc: '멀리 있는 별을 대신 모아 와요', cost: 250 },
    { id: 'fox', name: '눈여우', desc: '기적 게이지가 가만히 있어도 조금씩 차요', cost: 300 },
    { id: 'owlet', name: '아기 부엉이', desc: '탄이 가까이 오면 대신 종을 울려 지워 줘요 (9초마다)', cost: 350 },
    { id: 'fairy', name: '꼬마 요정', desc: '지나쳐 버린 집에 선물을 대신 넣어 줘요 (7초마다)', cost: 400 },
    { id: 'robo', name: '꼬마 로봇', desc: '굴뚝 위를 지날 때 맞춰서 선물을 대신 떨어뜨려요', cost: 500 }
  ];
  for (const s of sleighs) if (s.pal) XS.defSprite('sleigh_' + s.id, XS.sleighRows, s.pal);

  XS.sleigh = () => sleighs.find(s => s.id === XS.save.data.sleigh) || sleighs[0];
  XS.petDef = () => pets.find(p => p.id === XS.save.data.pet) || pets[0];
  XS.sleighSpr = s => (s.pal ? 'sleigh_' + s.id : 'sleigh');
})();
