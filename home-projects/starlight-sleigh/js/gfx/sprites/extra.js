// 동료, 새 방해꾼, 폭죽 상자 그림
(function () {
  // 동료 셋
  XS.defSprite('pet_snowbud', [
    '...kkkk...',
    '..krrrrk..',
    '..kwwwwk..',
    '.kwkwwkwk.',
    '.kwwoowwk.',
    '..kwwwwk..',
    '.kwwwwwwk.',
    'kwwwkwwwsk',
    'kwwwwwwssk',
    '.kkkkkkkk.'
  ]);
  XS.defSprite('pet_penguin', [
    '...kkkk...',
    '..knnnnk..',
    '.knwnnwnk.',
    '.knnoonnk.',
    '.knwwwwnk.',
    'knnwwwwnnk',
    'knnwwwwnnk',
    '.knwwwwnk.',
    '..kooook..',
    '..kk..kk..'
  ]);
  XS.defSprite('pet_fairy', [
    [
      '..k....k..',
      '.kik..kik.',
      'kiiikkiiik',
      'kiikllkiik',
      '.kkllllkk.',
      '..klfflk..',
      '..kffffk..',
      '..kgggk...',
      '..kgggk...',
      '...kkk....'
    ],
    [
      '..........',
      '..........',
      'kkk.kk.kkk',
      'kiikllkiik',
      'kiillllkik',
      '.kklfflkk.',
      '..kffffk..',
      '..kgggk...',
      '..kgggk...',
      '...kkk....'
    ]
  ]);
  XS.defSprite('pet_none', ['..........']);

  // 부엉이 (지그재그로 날아옴)
  XS.defSprite('owl', [
    [
      '..kk....kk....',
      '.kbbkkkkbbk...',
      'kbbbbbbbbbbk..',
      'kbywbbbywbbkk.',
      'kbykbbbykbbbbk',
      'kbbbooobbbbbbk',
      '.kbbbobbtbbbbk',
      '.kbttttttbbbk.',
      '..kbttttbbbk..',
      '...kbbbbbkk...',
      '....ko.ok.....'
    ],
    [
      '..kk....kk....',
      '.kbbkkkkbbk...',
      'kbbbbbbbbbbk..',
      'kbywbbbywbbk..',
      'kbykbbbykbbk..',
      'kbbbooobbbbkk.',
      '.kbbbobbtbbbbk',
      '.kbttttttbbbbk',
      '..kbttttbbbbbk',
      '...kbbbbbkkkk.',
      '....ko.ok.....'
    ]
  ]);

  // 얼음 기뢰 (가까이 가거나 터뜨리면 얼음 조각이 사방으로)
  XS.defSprite('mine', [
    '.....k.....',
    '..k.kik.k..',
    '...kiIik...',
    '.kkIIIIIkk.',
    '..kIInIIk..',
    'kiIInrnIIik',
    '..kIInIIk..',
    '.kkIIIIIkk.',
    '...kiIik...',
    '..k.kik.k..',
    '.....k.....'
  ]);

  // 폭죽 상자
  XS.defSprite('pw_bomb', [
    '.kkkkkkkkk.',
    'kRRRRRRRRRk',
    'kRyRRyRRyRk',
    'kRRyRyRyRRk',
    'kRRRywyRRRk',
    'kRyyywyyyRk',
    'kRRRywyRRRk',
    'kRRyRyRyRRk',
    'kRRRRRRRRRk',
    '.kkkkkkkkk.'
  ]);
  // 석탄 집 표시 (선물을 넣으면 안 되는 집)
  XS.defSprite('cross', [
    'kk...kk',
    'krk.krk',
    '.krkrk.',
    '..krk..',
    '.krkrk.',
    'krk.krk',
    'kk...kk'
  ]);
  // 금빛 집 표시
  XS.defSprite('crown', [
    'k..k..k',
    'yk.yk.y',
    'yykyyky',
    'yyyyyyy',
    'kkkkkkk'
  ]);
})();
