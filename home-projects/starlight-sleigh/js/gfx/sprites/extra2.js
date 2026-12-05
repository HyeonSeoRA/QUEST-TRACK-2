// 2부에 나오는 방해꾼과 새 동료 그림
(function () {
  // 유령 (보였다 안 보였다 한다)
  XS.defSprite('ghost', [
    '...kkkkkk...',
    '..kwwwwwwk..',
    '.kwwwwwwwwk.',
    '.kwnnwwnnwk.',
    'kwwnnwwnnwwk',
    'kwwwwwwwwwwk',
    'kwwwwnnwwwwk',
    'kwwwwnnwwwwk',
    'kwwwwwwwwwwk',
    'kwwwwwwwwwwk',
    'kwkwwkkwwkwk',
    'kk.kk..kk.kk'
  ]);
  // 장난감 드론 (두 줄로 쏜다)
  XS.defSprite('drone', [
    [
      'kkkkk....kkkkk',
      '.kak......kak.',
      '..k..kkkk..k..',
      '.kkkkeeeekkkk.',
      'kEeerreeeeeeEk',
      'kEeerreeeeeeEk',
      '.kkEEEEEEEEkk.',
      '...kkyykyykk..',
      '.....kk.kk....'
    ],
    [
      '.kkk......kkk.',
      '.kak......kak.',
      '..k..kkkk..k..',
      '.kkkkeeeekkkk.',
      'kEeerreeeeeeEk',
      'kEeerreeeeeeEk',
      '.kkEEEEEEEEkk.',
      '...kkyykyykk..',
      '.....kk.kk....'
    ]
  ]);
  XS.defSprite('pet_owlet', [
    '.kk....kk.',
    'kbbkkkkbbk',
    'kbbbbbbbbk',
    'kywbbbbywk',
    'kykbookykk',
    'kbbbobbbbk',
    '.kbttttbk.',
    '.kbttttbk.',
    '..kbbbbk..',
    '...k..k...'
  ]);
  XS.defSprite('pet_fox', [
    'kk......kk',
    'kok....kok',
    'kookkkkook',
    'kooooooook',
    'konoooonok',
    'kwoooooowk',
    '.kwwokwwk.',
    '..kwwwwk..',
    '...kkkk...'
  ]);
  XS.defSprite('pet_robo', [
    '....kk....',
    '....ky....',
    '.kkkkkkkk.',
    '.kaaaaaak.',
    '.kackkcak.',
    '.kaaaaaak.',
    '.kkkkkkkk.',
    'kekerrekek',
    '.kkeeeekk.',
    '..kk..kk..'
  ]);
})();
