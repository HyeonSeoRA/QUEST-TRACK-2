// 줍는 것들과 화면 표시용 작은 그림
(function () {
  const star = [
    '....k....',
    '...kyk...',
    '...kyk...',
    'kkkywykkk',
    'kyywwwyyk',
    '.kyywyyk.',
    '.kyyyyyk.',
    'kyyk.kyyk',
    'kkk...kkk'
  ];
  XS.sprites.star = {
    frames: [XS.px.bake(star), XS.px.bake(star, { y: '#ffe27a' }), XS.px.bake(star, { y: '#fff0a0', w: '#ffffff' }), XS.px.bake(star, { y: '#ffe27a' })], w: 9, h: 9
  };

  // 생강 쿠키 (체력 회복)
  XS.defSprite('cookie', [
    '..kkkkk..',
    '.kttttbk.',
    'ktwtttttk',
    'ktttttrtk',
    'kttgttttk',
    'ktttttttk',
    'kbttwttbk',
    '.kbtttbk.',
    '..kkkkk..'
  ]);

  const heart = [
    '.kk...kk.',
    'krrk.krrk',
    'krprkrrrk',
    'krrrrrrrk',
    '.krrrrrk.',
    '..krrrk..',
    '...krk...',
    '....k....'
  ];
  XS.sprites.heart = {
    frames: [XS.px.bake(heart), XS.px.bake(heart, { r: '#343058', p: '#444070' })], w: 9, h: 8
  };

  // 도움 상자: 자석 / 방패 / 세 갈래 선물
  XS.defSprite('pw_magnet', [
    '.kkkkkkkkk.',
    'kCCCCCCCCCk',
    'kCwwCCCwwCk',
    'kCrrCCCrrCk',
    'kCrrCCCrrCk',
    'kCrrCCCrrCk',
    'kCrrrrrrrCk',
    'kCCrrrrrCCk',
    'kCCCCCCCCCk',
    '.kkkkkkkkk.'
  ]);
  XS.defSprite('pw_shield', [
    '.kkkkkkkkk.',
    'kVVVVVVVVVk',
    'kViiiiiiiVk',
    'kViccccciVk',
    'kViccwcciVk',
    'kViccccciVk',
    'kVViccciVVk',
    'kVVViciVVVk',
    'kVVVViVVVVk',
    '.kkkkkkkkk.'
  ]);
  XS.defSprite('pw_triple', [
    '.kkkkkkkkk.',
    'kGGGGGGGGGk',
    'kGGGyryGGGk',
    'kGGGrrrGGGk',
    'kGGGGGGGGGk',
    'kGyryGyryGk',
    'kGrrrGrrrGk',
    'kGrrrGrrrGk',
    'kGGGGGGGGGk',
    '.kkkkkkkkk.'
  ]);

  // 굴뚝 위 표시 화살
  XS.defSprite('arrow', [
    'kkkkkkk',
    'kyyyyyk',
    '.kyyyk.',
    '..kyk..',
    '...k...'
  ]);
  // 선물 개수 점
  XS.defSprite('pip', [
    'kkkkk',
    'kryrk',
    'kyyyk',
    'kryrk',
    'kkkkk'
  ]);
  // 종 (기적 게이지)
  XS.defSprite('bell', [
    '....k....',
    '...kyk...',
    '..kyyyk..',
    '..kywyk..',
    '.kyywyyk.',
    '.kyyyyYk.',
    'kyyyyyYYk',
    'kkkkkkkkk',
    '...kYk...'
  ]);
  // 잠긴 스테이지 자물쇠
  XS.defSprite('lock', [
    '..kkkk..',
    '.kaaaak.',
    '.kak.ak.',
    'kkkkkkkk',
    'kyyyyyYk',
    'kyykkyYk',
    'kyykkyYk',
    'kyyyyYYk',
    'kkkkkkkk'
  ]);
})();
