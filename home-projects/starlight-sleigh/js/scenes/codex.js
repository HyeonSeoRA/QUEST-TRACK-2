// 도감 — 만난 방해꾼과 보스가 기록된다. 아직 못 만난 것은 물음표로 보인다
(function () {
  const ui = XS.ui, I = XS.input;
  let back, sel = 0, t = 0;

  const E = XS.data.codex = [
    { id: 'crow', spr: 'crow', name: '까마귀', desc: '곧장 날아온다. 가끔 썰매 높이로 따라붙는다. 빛탄 한 방이면 된다.' },
    { id: 'bat', spr: 'bat', name: '얼음 박쥐', desc: '잠깐 멈췄다가 썰매를 향해 내리꽂는다. 멈춘 순간이 쏠 기회.' },
    { id: 'snowman', spr: 'snowman', name: '눈사람', desc: '땅에서 눈덩이를 던진다. 선물을 떨어뜨려 맞히면 보너스.' },
    { id: 'cloud', spr: 'cloud', name: '먹구름', desc: '번쩍인 뒤 바로 아래로 번개를 내리친다. 노란 기둥이 보이면 비켜야 한다.' },
    { id: 'thief', spr: 'thief', name: '풍선 도둑', desc: '풍선을 타고 떠다니며 석탄을 던진다. 쓰러뜨리면 별을 많이 준다.' },
    { id: 'spirit', spr: 'spirit', name: '얼음 정령', desc: '자리를 잡고 얼음 조각을 세 갈래로 쏜다. 오래 두면 귀찮다.' },
    { id: 'rocket', spr: 'rocket', name: '폭죽', desc: '땅에서 솟아 썰매 높이에서 터진다. 빨간 줄이 예고.' },
    { id: 'owl', spr: 'owl', name: '부엉이', desc: '크게 위아래로 흔들리며 다가와 깃털을 쏜다.' },
    { id: 'mine', spr: 'mine', name: '얼음 기뢰', desc: '가까이 가거나 터뜨리면 얼음이 사방으로 튄다. 멀리서 쏘자.' },
    { id: 'ghost', spr: 'ghost', name: '눈 유령', desc: '보였다 안 보였다 한다. 흐릿할 때는 맞지도 때리지도 못한다.' },
    { id: 'drone', spr: 'drone', name: '장난감 드론', desc: '썰매 높이를 따라오며 불꽃을 두 줄로 쏜다.' },
    { id: '까악 대왕', spr: 'face_crow', name: '까악 대왕', boss: true, desc: '반짝이는 건 뭐든 갖고 싶은 까마귀들의 왕. 붉은 띠가 보이면 돌진이 온다.' },
    { id: '눈거인 블리자', spr: 'face_golem', name: '눈거인 블리자', boss: true, desc: '항구 끝에서 깨어난 눈거인. 큰 눈덩이는 땅에서 터져 다시 튄다.' },
    { id: '서리 왕자 잭', spr: 'face_frost', name: '서리 왕자 잭', boss: true, desc: '선물을 받아 본 적 없는 서리 요정. 가는 줄이 보이면 곧 광선이다.' },
    { id: '장난감 대장 틱톡', spr: 'pet_robo', name: '장난감 대장 틱톡', boss: true, desc: '태엽이 풀리지 않는 공장의 대장. 발밑에서 폭죽을 쏘아 올린다.' },
    { id: '그림자 썰매', spr: 'sleigh', name: '그림자 썰매', boss: true, desc: '산타를 흉내 내는 검은 썰매. 선물 대신 석탄을 뿌린다.' }
  ];
  const seen = e => XS.save.data.seen[e.id] || 0;

  XS.scenes.codex = {
    enter() { back = new ui.Backdrop('forest', 111); t = 0; },
    update(dt) {
      t += dt;
      back.update(dt, 8);
      if (XS.sm.busy()) return;
      if (I.pressed('up')) { sel = (sel + E.length - 4) % E.length; XS.sfx('uiMove'); }
      if (I.pressed('down')) { sel = (sel + 4) % E.length; XS.sfx('uiMove'); }
      sel = ui.nav(sel, E.length, true);
      if (I.back()) { XS.sfx('uiBack'); XS.go('title'); }
    },
    draw(g) {
      back.draw(g);
      g.fillStyle = 'rgba(6,8,30,.6)';
      g.fillRect(0, 0, XS.W, XS.H);
    },
    drawUI(c) {
      const found = E.filter(e => seen(e) > 0).length;
      ui.title(c, '도감  ' + found + ' / ' + E.length, XS.W / 2, 8, 16, '#ffd44f');
      E.forEach((e, i) => {
        const x = 34 + (i % 4) * 104, y = 34 + Math.floor(i / 4) * 40, on = i === sel, got = seen(e) > 0;
        if (ui.hot(x, y, 100, 36)) sel = i;
        ui.panel(c, x, y, 100, 36, { edge: on ? 'rgba(255,212,79,.95)' : e.boss ? 'rgba(255,124,138,.4)' : 'rgba(255,255,255,.16)', fill: on ? 'rgba(52,40,96,.95)' : 'rgba(14,18,48,.88)', shine: false });
        const s = XS.sprites[e.spr], sc = Math.min(1, 26 / s.h, 30 / s.w);
        if (got) ui.spr(c, e.spr, Math.floor(t * 6), x + 6 + (30 - s.w * sc) / 2, y + (36 - s.h * sc) / 2, { scale: sc });
        else XS.text(c, '?', x + 21, y + 10, { size: 16, align: 'center', color: '#4a5280' });
        XS.text(c, got ? e.name : '???', x + 42, y + 6, { size: 10, color: got ? (e.boss ? '#ff7c8a' : '#fff') : '#6a7090' });
        if (got) XS.text(c, 'x' + seen(e), x + 42, y + 20, { size: 10, color: '#8a94c0' });
      });
      const cur = E[sel], got = seen(cur) > 0;
      ui.panel(c, 34, 198, 412, 44);
      XS.text(c, got ? cur.name : '아직 만나지 못했어요', 46, 203, { size: 12, color: got ? '#ffd44f' : '#8a94c0' });
      XS.wrap(c, got ? cur.desc : '스테이지를 더 날아 보면 만날 수 있어요.', 388, 10).forEach((ln, r) => XS.text(c, ln, 46, 219 + r * 11, { size: 10, color: '#d8e0ff' }));
      ui.hint(c, '방향키 고르기    Esc 돌아가기');
    }
  };
})();
