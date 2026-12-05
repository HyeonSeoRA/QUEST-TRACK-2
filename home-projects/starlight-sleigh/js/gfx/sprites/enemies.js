// 방해꾼들과 그들이 던지는 것
(function () {
  // 까마귀 (왼쪽으로 날아옴) — 날개 올림 / 내림
  XS.defSprite('crow', [
    [
      '.......kk.......',
      '......kddk......',
      '......kdddk.....',
      '.......kdddk....',
      '..kkkk.kddddk...',
      '.kdrddkkdddddkk.',
      'yydddddddddddddk',
      '.kkdddddddddddk.',
      '...kkdddddddkk..',
      '.....kkkkkkk....'
    ],
    [
      '................',
      '................',
      '................',
      '................',
      '..kkkk..........',
      '.kdrddkkkkkkkkk.',
      'yydddddddddddddk',
      '.kkddddddddddkk.',
      '...kkddddddkk...',
      '.....kddddk.....',
      '......kdddk.....',
      '.......kkk......'
    ]
  ]);

  // 얼음 박쥐
  XS.defSprite('bat', [
    [
      'k............k',
      'kvk........kvk',
      'kvvk.k..k.kvvk',
      'kvvvkVkkVkvvvk',
      '.kvvVcVVcVvvk.',
      '..kvVVVVVVvk..',
      '...kkVwwVkk...',
      '.....kkkk.....'
    ],
    [
      '..............',
      '.....k..k.....',
      '....kVkkVk....',
      '.kkkVcVVcVkkk.',
      'kvvvVVVVVVvvvk',
      'kvvkkVwwVkkvvk',
      'kvk..kkkk..kvk',
      'kk..........kk'
    ]
  ]);

  // 눈사람 (눈덩이를 던짐)
  XS.defSprite('snowman', [
    '.....kkkkkk.....',
    '.....kEEEEk.....',
    '.....kEEEEk.....',
    '.....krrrrk.....',
    '...kkkkkkkkkk...',
    '....kwwwwwwk....',
    '...kwkwwwkwwk...',
    '.kooowwwwwwwk...',
    '...kwwkkkwwwk...',
    '....kwwwwwwk....',
    '...krrrrrrrrk...',
    '..kwwwwwwwrrwk..',
    '.kwwwwwkwwwrwwk.',
    '.kwwwwwwwwwwwsk.',
    'kwwwwwwkwwwwwssk',
    'kwwwwwwwwwwwsssk',
    'kwwwwwwkwwwwsssk',
    '.kwwwwwwwwwsssk.',
    '..kwwwwwwssssk..',
    '...kkkkkkkkkk...'
  ]);

  // 먹구름 (번개를 내리침)
  XS.defSprite('cloud', [
    '..........kkkkkk................',
    '........kkaaaaaakk....kkkk......',
    '.......kaaaaaeeeeek.kkaaaakk....',
    '....kkkaaaeeeeeeeeekaaaeeeeek...',
    '...kaaaeeeeeeeeeeeeeeeeeeeeeek..',
    '..kaaeeeeeeeeeeeeeeeeeeeeeeeeek.',
    '.kaaeeeeekkeeeeeeekkeeeeeeeeeek.',
    '.kaeeeeeeeykkeeekkyeeeeeeeeeeek.',
    'kaeeeeeeeeyykeeekyyeeeeeeeeeeEEk',
    'keeeeeeeeeeeeeeeeeeeeeeeeeeeEEEk',
    'keeeeeeeeeeeekkkkkeeeeeeeeeEEEEk',
    '.kEeeeeeeeeekeeeeekeeeeeeEEEEEk.',
    '..kEEEeeeeeeeeeeeeeeeeEEEEEEEk..',
    '...kkEEEEEEkkEEEEEEEEkkEEEEkk...',
    '.....kkkkkk..kkkkkkkk..kkkk.....'
  ]);

  // 풍선을 탄 선물 도둑
  XS.defSprite('thief', [
    '.....kkkkkk.....',
    '...kkmmmmmmkk...',
    '..kmmwwmmmmmmk..',
    '..kmwmmmmmmmmk..',
    '.kmmwmmmmmmmmmk.',
    '.kmmmmmmmmmmmmk.',
    '.kmmmmmmmmmmmmk.',
    '..kmmmmmmmmmmk..',
    '..kmmmmmmmmmmk..',
    '...kkmmmmmmkk...',
    '.....kkmmkk.....',
    '.......kk.......',
    '.......a........',
    '......a.........',
    '.kk....a.....kk.',
    '.kgk..kaak..kgk.',
    '..kgkkggggkkgk..',
    '...kggggggggk...',
    '...kgykggkygk...',
    '...kggggggggk...',
    '....kgwkwkgk....',
    '..kkkkggggkk....',
    '.kbbbkEEEEEkk...',
    'kbtbbkEEEEEkgk..',
    'kbbbbkEEkEEkkk..',
    '.kkkkkkk.kkk....'
  ]);

  // 얼음 정령
  XS.defSprite('spirit', [
    [
      '......kk......',
      '.....kiik.....',
      '.....kiIk.....',
      '....kiiIIk....',
      '...kiiiiIIk...',
      '..kiiiiiiIIk..',
      '..kinniinnIk..',
      '.kiinwiinwIIk.',
      '.kiiiiiiiIIIk.',
      '.kiiinnniIIck.',
      '.kIiiiiiIIIck.',
      '..kIIiiIIIck..',
      '..kcIIIIIcck..',
      '...kkcIIcckk..',
      '.....kcck.....',
      '......kk......'
    ],
    [
      '.......kk.....',
      '......kiik....',
      '.....kiiIk....',
      '....kiiIIk....',
      '...kiiiiIIk...',
      '..kiiiiiiIIk..',
      '..kinniinnIk..',
      '.kiinwiinwIIk.',
      '.kiiiiiiiIIIk.',
      '.kiiinnniIIck.',
      '.kIiiiiiIIIck.',
      '..kIIiiIIIck..',
      '..kcIIIIIcck..',
      '...kcIIIcck...',
      '....kkcckk....',
      '......kk......'
    ]
  ]);

  // 폭죽 로켓
  XS.defSprite('rocket', [
    '...k...',
    '..krk..',
    '..krk..',
    '.krrrk.',
    '.kwwwk.',
    '.krrrk.',
    '.kwwwk.',
    '.krrrk.',
    'kkrrrkk',
    'kykkkyk',
    'kk.o.kk',
    '..oyo..',
    '...o...'
  ]);

  // ── 날아오는 것들 ──
  XS.defSprite('b_snow', [
    '..kkk..',
    '.kwwwk.',
    'kwwwwsk',
    'kwwwssk',
    'kwwsssk',
    '.ksssk.',
    '..kkk..'
  ]);
  XS.defSprite('b_bigsnow', [
    '....kkkkk....',
    '..kkwwwwwkk..',
    '.kwwwwwwwwsk.',
    '.kwwwwwwwssk.',
    'kwwwwwwwwsssk',
    'kwwwwwwwssssk',
    'kwwwwwwsssssk',
    'kwwwwwssssssk',
    'kwwwsssssssak',
    '.kwsssssssak.',
    '.ksssssssaak.',
    '..kkssaaakk..',
    '....kkkkk....'
  ]);
  XS.defSprite('b_coal', [
    '.kkkk.',
    'kEEdEk',
    'kEddek',
    'kdEddk',
    'kEdddk',
    '.kkkk.'
  ]);
  XS.defSprite('b_shard', [
    '...kkkk.',
    '.kkiiIIk',
    'kwiiIIck',
    '.kkiIIck',
    '...kkkk.'
  ]);
  XS.defSprite('b_feather', [
    '....kkk.',
    '..kkdddk',
    'kkdEdddk',
    '..kkdddk',
    '....kkk.'
  ]);
  XS.defSprite('b_orb', [
    '..ccc..',
    '.ciiic.',
    'ciiwiic',
    'ciwwwic',
    'ciiwiic',
    '.ciiic.',
    '..ccc..'
  ]);
  XS.defSprite('b_spark', [
    '..y..',
    '.yoy.',
    'yowoy',
    '.yoy.',
    '..y..'
  ]);
})();
