// 산타 썰매, 루돌프, 선물, 빛탄 — 글자 하나가 점 하나 (색은 pixel.js 의 PAL)
(function () {
  // 썰매에 앉은 산타 (오른쪽을 봄). 뒤에 선물 자루
  XS.sleighRows = [
    '...........rrr................',
    '.....kkk..krrrk...............',
    '....kbbbkkrrrrrk..............',
    '...kbtttbkrrrrrrk.............',
    '..kbttttbkwwwwwwwk............',
    '..kbtbtttkwffkffk.............',
    '.kbttttttkwfffffpk........kk..',
    '.kbtttbttkwwwwwwk........kyyk.',
    '.kbttttttkkwwwwkrrk......ky.yk',
    '.kbtbttttkrrwwrrrrfk.....kyyk.',
    'kkkkkkkkkkrrrrrrrrkkk.....kyk.',
    'krrrrrrrrrrrrrrrrrrrrkk...kyk.',
    'kywyyyyyyywyyyyyyyywyyykk.kyk.',
    'krrrrrrrrrrrrrrrrrrrrrrrrkyyk.',
    'kRrrrrrrrrrrrrrrrrrrrrrrrryk..',
    '.kRRrrrrrrrrrrrrrrrrrrrrrkk...',
    '..kkRRRRRRRRRRRRRRRRRRRkk.....',
    '....kyk.............kyk.......',
    'kyk.kyk.............kyk...kyk.',
    'kyyyyyyyyyyyyyyyyyyyyyyyyyyyk.',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkk..'
  ];
  XS.defSprite('sleigh', XS.sleighRows);

  // 루돌프 — 다리를 편 모습 / 모은 모습
  const body = [
    '................B...B...',
    '...............B.B.B.B..',
    '................BB.BB...',
    '.................BkB....',
    '................kbbbkk..',
    '...............kbbwkbbk.',
    '...............kbbbbbbrr',
    '..............kbbbbttkrr',
    '.kkkkkkkkkkkkkbbbbkkk...',
    'kwbbbbbbbbbbbbbbbbk.....',
    'kwbbbbbbbbrrbbbbbk......',
    '.kbbbbbbbbrrbbbbbk......',
    '.kbbttttttyyttbbk.......',
    '..kkkkkkkkkkkkkk........'
  ];
  // 다리가 몸 아래로 모이는 중간 모습
  const mid = body.concat([
    '..kbk.kbk..kbk.kbk......',
    '..kbk.kbk..kbk.kbk......',
    '..kbk..kbk.kbk..kbk.....',
    '..kk....kk.kk....kk.....'
  ]);
  XS.defSprite('reindeer', [
    body.concat([
      '..kbk.kbk..kbk.kbk......',
      '.kbk...kbk..kbk.kbk.....',
      'kbk.....kbk..kbk.kbk....',
      'kk.......kk...kk..kk....'
    ]),
    mid,
    body.concat([
      '...kbkkbk..kbkkbk.......',
      '....kbbk....kbbk........',
      '....kkkk....kkkk........',
      '........................'
    ]),
    mid
  ]);

  // 선물 상자 — 색만 바꿔 네 가지
  const gift = [
    '.yy..yy.',
    '..yyyy..',
    'kkkyykkk',
    'krryyrrk',
    'kywyyyyk',
    'krryyrrk',
    'kRRyYRRk',
    'kkkkkkkk'
  ];
  const P = XS.px;
  const variants = [
    null,
    { r: '#35a862', R: '#1d6e48' },
    { r: '#5cc8f2', R: '#2c80c2', y: '#ffffff', Y: '#c8ced8' },
    { r: '#8c62d8', R: '#4c318c' }
  ];
  XS.sprites.present = { frames: variants.map(v => P.bake(gift, v)), w: 8, h: 8 };

  // 루돌프 코에서 나가는 빛탄
  XS.defSprite('shot', [
    [
      '..rrrrp..',
      'rrppwwwwp',
      '..rrrrp..'
    ],
    [
      '...rrpp..',
      '.rppwwwww',
      '...rrpp..'
    ]
  ]);

  // 진행 막대에 쓰는 꼬마 썰매
  XS.defSprite('miniSleigh', [
    '..rw.....',
    '.kwwk..B.',
    'krrrrkbbr',
    'krrrrk.k.',
    '.yyyyy...'
  ]);
})();
