// 집·장애물·소품을 규칙으로 그려 낸다 — 같은 스테이지라도 집 모양이 여러 가지가 된다
(function () {
  const U = XS.U, px = XS.px;
  const M = 8;            // 지붕 위로 굴뚝이 솟을 자리
  const CHIM_W = 9;

  const STYLE = {
    village: { roofs: ['gable'], walls: ['#c85c40', '#d8a468', '#7c9ccc', '#b47c70', '#e4d4b4'], roof: ['#6c3c4e', '#4c4c80', '#7c4c3c'], wall: 'plaster' },
    forest: { roofs: ['gable', 'steep'], walls: ['#7c4e32', '#8e5e3e', '#6c4630'], roof: ['#34503c', '#4c3a30', '#2c4450'], wall: 'log' },
    city: { roofs: ['flat', 'flat', 'gable'], walls: ['#5c4c80', '#7c4c6c', '#4c5c90', '#8c6c5c', '#3e6478'], roof: ['#2c2448', '#3c2c50'], wall: 'brick' },
    harbor: { roofs: ['gable', 'flat'], walls: ['#e8e0d0', '#6ca4c4', '#c85c4c', '#e8c474'], roof: ['#34507c', '#7c3c3c', '#2c3c5c'], wall: 'plank' },
    mountain: { roofs: ['steep', 'steep', 'gable'], walls: ['#8e5e3e', '#a87a52', '#74503a'], roof: ['#4c302c', '#5c3c4c', '#3c3444'], wall: 'stone' },
    candy: { roofs: ['gable', 'dome', 'gable'], walls: ['#ff8cc0', '#ffd4e8', '#b48cff', '#7ade84'], roof: ['#d83a48', '#8c62d8', '#ff58a6'], wall: 'candy' },
    tropic: { roofs: ['gable', 'flat'], walls: ['#fff4d0', '#5cc8c0', '#ff8c70', '#ffd44f'], roof: ['#c85c40', '#2c80a0', '#8c5c3c'], wall: 'plank' },
    toy: { roofs: ['flat', 'gable', 'flat'], walls: ['#d83a48', '#2c80c2', '#35a862', '#ffd44f', '#8c62d8'], roof: ['#243262', '#4c318c'], wall: 'brick' },
    desert: { roofs: ['flat', 'dome', 'gable'], walls: ['#e8c890', '#d8a870', '#f0dcb0'], roof: ['#a8603c', '#7c4838'], wall: 'plaster' },
    space: { roofs: ['dome', 'flat', 'gable'], walls: ['#7c84a8', '#5c6ca0', '#a8b0d0'], roof: ['#2c3470', '#4c318c'], wall: 'plank' },
    dawn: { roofs: ['gable', 'steep'], walls: ['#c85c40', '#d8a468', '#b47c70', '#e4d4b4'], roof: ['#6c3c4e', '#7c4c3c', '#4c4c80'], wall: 'plaster' },
    pole: { roofs: ['dome', 'gable'], walls: ['#d83a48', '#35a862', '#e4ecf7'], roof: ['#35a862', '#d83a48', '#2c80c2'], wall: 'candy' }
  };

  // 왼쪽 위에서 달빛이 비치는 것처럼 좌우·위아래로 명암을 얹는다 (그림이 있는 곳에만)
  function volume(g, w, h) {
    g.save();
    g.globalCompositeOperation = 'source-atop';
    const gx = g.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, 'rgba(255,255,255,.12)'); gx.addColorStop(0.45, 'rgba(255,255,255,0)'); gx.addColorStop(1, 'rgba(8,6,40,.26)');
    g.fillStyle = gx; g.fillRect(0, 0, w, h);
    const gy = g.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, 'rgba(255,255,255,.07)'); gy.addColorStop(1, 'rgba(8,6,40,.16)');
    g.fillStyle = gy; g.fillRect(0, 0, w, h);
    g.restore();
  }

  const shade = (c, k) => (k < 0 ? U.mix(c, '#0a0820', -k) : U.mix(c, '#ffffff', k));

  function drawWindow(g, x, y, w, h, lit) {
    px.rect(g, x - 1, y - 1, w + 2, h + 2, '#2a1c30');
    px.rect(g, x, y, w, h, lit ? '#ffd44f' : '#34406c');
    if (lit) { px.rect(g, x, y, w, 1, '#fff3b0'); px.rect(g, x, y, 1, h, '#fff3b0'); px.rect(g, x, y + h - 2, w, 2, '#ffb84a'); px.rect(g, x + w - 1, y, 1, h, '#ff9c5a'); }   // 따뜻한 불빛과 커튼 그늘
    else px.rect(g, x, y, 2, 1, '#5a6aa0');
    px.rect(g, x + (w >> 1), y, 1, h, '#2a1c30');
    px.rect(g, x, y + (h >> 1), w, 1, '#2a1c30');
    px.rect(g, x - 1, y + h + 1, w + 2, 1, '#f4f8ff');     // 창턱에 쌓인 눈
  }

  function drawDoor(g, x, y, lit) {
    px.rect(g, x - 1, y - 1, 8, 12, '#2a1c30');
    px.rect(g, x, y, 6, 11, '#6c4028');
    px.rect(g, x, y, 6, 1, '#8c5c3c');
    px.rect(g, x + 4, y + 6, 1, 1, '#ffd44f');
    px.rect(g, x + 1, y + 2, 4, 2, lit ? '#ffd44f' : '#34406c');     // 문에 난 작은 창
    px.rect(g, x + 5, y + 1, 1, 10, '#4c2c1c');
    if (lit) {     // 선물을 받은 집은 문에 화환이 걸린다
      px.ring(g, x + 3, y + 3, 2, '#35a862');
      px.rect(g, x + 3, y + 5, 1, 1, '#d83a48');
    }
  }

  function drawChimney(g, cx, top, bottom) {
    const x = cx - (CHIM_W >> 1);
    px.rect(g, x - 1, top + 1, CHIM_W + 2, bottom - top, '#2a1c30');
    px.rect(g, x, top + 2, CHIM_W, bottom - top - 1, '#a84838');
    px.rect(g, x + CHIM_W - 2, top + 2, 2, bottom - top - 1, '#7c3028');
    for (let y = top + 4; y < bottom; y += 3) px.rect(g, x, y, CHIM_W, 1, '#7c3028');
    px.rect(g, x - 1, top + 1, CHIM_W + 2, 2, '#1a1423');          // 굴뚝 구멍
    px.rect(g, x, top + 3, CHIM_W, 1, '#c86454');                   // 굴뚝 테두리 벽돌
    px.rect(g, x, top + 4, 1, bottom - top - 4, '#c86454');
    px.rect(g, x - 2, top - 1, 3, 2, '#f4f8ff');                   // 양옆에 쌓인 눈
    px.rect(g, x + CHIM_W - 1, top - 1, 3, 2, '#f4f8ff');
  }

  function wallTexture(g, kind, x, y, w, h, col) {
    px.rect(g, x - 1, y, w + 2, h, '#2a1c30');
    px.rect(g, x, y, w, h, col);
    const dk = shade(col, -0.22), lt = shade(col, 0.14);
    if (kind === 'log' || kind === 'plank') {
      for (let yy = y + 3; yy < y + h; yy += 4) px.rect(g, x, yy, w, 1, dk);
    } else if (kind === 'brick') {
      for (let yy = y + 3; yy < y + h; yy += 4) px.rect(g, x, yy, w, 1, dk);
      for (let yy = y, r = 0; yy < y + h; yy += 4, r++) for (let xx = x + (r % 2 ? 3 : 7); xx < x + w; xx += 8) px.rect(g, xx, yy, 1, 3, dk);
    } else if (kind === 'stone') {
      px.rect(g, x, y + h - 7, w, 7, '#7c8498');
      for (let xx = x + 3; xx < x + w; xx += 6) px.rect(g, xx, y + h - 7, 1, 7, '#474c62');
      px.rect(g, x, y + h - 4, w, 1, '#474c62');
      for (let yy = y + 3; yy < y + h - 7; yy += 4) px.rect(g, x, yy, w, 1, dk);
    } else if (kind === 'candy') {
      for (let xx = x + 3; xx < x + w; xx += 6) px.rect(g, xx, y, 2, h, lt);
    }
    px.rect(g, x, y, w, 1, dk);
    px.rect(g, x + w - 2, y, 2, h, dk);
    px.rect(g, x, y + 1, 1, h - 1, lt);            // 빛 받는 모서리
  }

  // 집 한 채. 선물 받기 전(cv)과 받은 뒤(lit) 그림을 둘 다 만든다
  XS.genHouse = function (rnd, theme) {
    const S = STYLE[theme] || STYLE.village;
    const roofKind = rnd.pick(S.roofs);
    const wallCol = rnd.pick(S.walls), roofCol = rnd.pick(S.roof);
    let wallW, wallH, roofH, wants = 1;
    if (roofKind === 'flat') { wallW = rnd.int(30, 50); wallH = rnd.int(34, 52); roofH = 3; wants = wallW > 45 ? 3 : rnd.chance(0.5) ? 2 : 1; }
    else if (roofKind === 'steep') { wallW = rnd.int(32, 46); wallH = rnd.int(14, 18); roofH = rnd.int(20, 26); }
    else if (roofKind === 'dome') { wallW = rnd.int(34, 44); wallH = 0; roofH = rnd.int(18, 22); }
    else { wallW = rnd.int(28, 46); wallH = rnd.int(18, 25); roofH = rnd.int(11, 16); if (wallW > 40 && rnd.chance(0.35)) wants = 2; }
    const over = roofKind === 'flat' || roofKind === 'dome' ? 1 : 3;
    const w = wallW + over * 2, h = M + roofH + wallH;
    const mid = w / 2;
    const side = rnd.chance(0.5) ? 0.27 : 0.73;
    const chimX = Math.round(w * side);

    let roofY;
    if (roofKind === 'flat') roofY = () => M;
    else if (roofKind === 'dome') roofY = xr => M + roofH * (1 - Math.sqrt(Math.max(0, 1 - Math.pow((xr - mid) / mid, 2))));
    else roofY = xr => M + roofH * (Math.abs(xr - mid) / mid);

    const lights = [], wins = [];

    function paint(lit) {
      const cv = px.canvas(w, h), g = cv.getContext('2d');
      drawChimney(g, chimX, 1, Math.ceil(roofY(chimX)) + 3);

      if (roofKind === 'dome') {
        for (let x = 0; x < w; x++) {
          const top = Math.round(roofY(x + 0.5));
          px.rect(g, x, top, 1, h - top, x < 1 || x > w - 2 ? '#2a1c30' : '#e4ecf7');
          px.rect(g, x, top, 1, 2, '#ffffff');
        }
        for (let yy = M + 6; yy < h; yy += 5) px.rect(g, 2, yy, w - 4, 1, '#b4c4de');
        for (let yy = M + 6, r = 0; yy < h; yy += 5, r++) for (let xx = (r % 2 ? 6 : 11); xx < w - 4; xx += 10) if (yy > roofY(xx) + 2) px.rect(g, xx, yy, 1, 5, '#b4c4de');
        px.ell(g, mid, h - 1, 5, 8, '#2a1c30');
        px.ell(g, mid, h - 1, 4, 7, lit ? '#ffd44f' : '#34406c');
        if (!lit) wins.push({ x: mid - 4, y: h - 8, w: 8, h: 8 });
      } else {
        const wy = M + roofH;
        wallTexture(g, S.wall, over, wy, wallW, wallH, wallCol);
        if (roofKind === 'flat') {
          px.rect(g, 0, M, w, 4, '#2a1c30');
          px.rect(g, 0, M, w, 3, roofCol);
          px.rect(g, 0, M - 1, w, 2, '#f4f8ff');
          px.rect(g, 2, M + 1, w - 6, 1, '#b4c4de');
        } else {
          // 지붕: 눈 덮인 모양을 먼저 깔고 그 위에 지붕 색을 얹는다
          for (let r = 0; r <= roofH + 1; r++) {
            const half = Math.round(((r + 1) / (roofH + 1)) * mid);
            px.rect(g, Math.round(mid) - half, M + r - 2, half * 2, 1, r > roofH - 1 ? '#b4c4de' : '#f4f8ff');
          }
          for (let r = 2; r <= roofH + 1; r++) {
            const half = Math.round(((r - 1) / (roofH + 1)) * mid) - 1;
            if (half > 0) px.rect(g, Math.round(mid) - half, M + r, half * 2, 1, r % 4 === 0 ? shade(roofCol, -0.2) : roofCol);
          }
          px.rect(g, over - 1, wy, wallW + 2, 1, '#2a1c30');
          if (roofH > 14) drawWindow(g, Math.round(mid) - 2, M + roofH - 9, 4, 4, lit);   // 다락 창
        }
        // 창문과 문
        const doorX = over + (side < 0.5 ? wallW - 11 : 5);
        if (roofKind === 'flat') {
          const cols = Math.floor((wallW - 6) / 9), rows = Math.floor((wallH - 16) / 10);
          const sx = over + Math.round((wallW - cols * 9 + 4) / 2);
          for (let r = 0; r < rows; r++) for (let c2 = 0; c2 < cols; c2++) {
            const on = lit ? rnd.chance(0.9) : false;
            drawWindow(g, sx + c2 * 9, wy + 6 + r * 10, 5, 5, on);
          }
          drawDoor(g, Math.round(mid) - 3, h - 11, lit);
        } else {
          drawDoor(g, doorX, h - 11, lit);
          const wx = side < 0.5 ? over + 5 : over + wallW - 12;
          drawWindow(g, wx, wy + Math.max(4, (wallH >> 1) - 4), 6, 6, lit);
          if (wallW > 38) drawWindow(g, Math.round(mid) - 3, wy + Math.max(4, (wallH >> 1) - 4), 6, 6, lit);
        }
      }
      px.rect(g, 0, h - 1, w, 1, '#f4f8ff');     // 발치의 눈
      // 처마 바로 아래에 드리운 그늘
      if (roofKind !== 'dome') { g.fillStyle = 'rgba(10,8,40,.26)'; g.fillRect(over, M + roofH + (roofKind === 'flat' ? 4 : 2), wallW, 2); g.fillStyle = 'rgba(10,8,40,.12)'; g.fillRect(over, M + roofH + (roofKind === 'flat' ? 6 : 4), wallW, 1); }
      // 처마 끝 고드름
      const eave = roofKind === 'flat' ? M + 4 : roofKind === 'dome' ? -1 : M + roofH + 2;
      if (eave > 0) for (let x = 1; x < w - 1; x += 2) {
        const len = (x * 7 + w * 3) % 5;
        if (len > 0 && len < 4) { px.rect(g, x, eave, 1, len, '#c4ecff'); px.rect(g, x, eave, 1, 1, '#ffffff'); }
      }
      // 벽 아래 쌓인 눈더미
      px.ell(g, 3, h - 1, 4, 2, '#f4f8ff'); px.ell(g, w - 4, h - 1, 5, 2, '#f4f8ff');
      px.rect(g, 1, h - 1, 6, 1, '#b4c4de'); px.rect(g, w - 8, h - 1, 6, 1, '#b4c4de');
      volume(g, w, h);
      return cv;
    }

    const cv = paint(false);
    const lit = paint(true);

    // 처마를 따라 꼬마전구 자리
    for (let x = 2; x < w - 1; x += 4) {
      if (Math.abs(x - chimX) < 7) continue;
      const y = roofKind === 'flat' ? M + 3 : Math.round(roofY(x)) + (roofKind === 'dome' ? 1 : 2);
      if (y < h - 2) lights.push({ x, y });
    }

    return { cv, lit, w, h, chimX, chimTop: 2, chimW: CHIM_W, wants, lights, roofY, glow: roofKind !== 'dome' };
  };

  // 날아서 넘어야 하는 키 큰 장애물
  XS.genHazard = function (rnd, theme) {
    let w, h, cv, g, hit;
    if (theme === 'city') {            // 시계탑
      w = 26; h = rnd.int(104, 122); cv = px.canvas(w, h); g = cv.getContext('2d');
      px.tri(g, 2, 22, w - 3, 22, w >> 1, 0, '#2a1c30');
      px.tri(g, 4, 21, w - 5, 21, w >> 1, 3, '#6c3c5e');
      px.tri(g, 4, 21, w >> 1, 21, w >> 1, 3, '#f4f8ff');
      px.rect(g, 3, 22, w - 6, h - 22, '#2a1c30');
      px.rect(g, 4, 22, w - 8, h - 22, '#5c4c80');
      for (let y = 46; y < h; y += 5) px.rect(g, 4, y, w - 8, 1, '#44386a');
      px.ell(g, w >> 1, 34, 7, 7, '#2a1c30');
      px.ell(g, w >> 1, 34, 6, 6, '#fff6d8');
      px.rect(g, w >> 1, 30, 1, 5, '#2a1c30'); px.rect(g, w >> 1, 34, 4, 1, '#2a1c30');
      for (let y = 54; y < h - 12; y += 16) { px.rect(g, 10, y, 6, 8, '#2a1c30'); px.rect(g, 11, y + 1, 4, 6, '#ffd44f'); }
      hit = { x: 5, y: 6, w: w - 10, h: h };
    } else if (theme === 'harbor') {   // 등대
      w = 24; h = rnd.int(104, 120); cv = px.canvas(w, h); g = cv.getContext('2d');
      px.tri(g, 5, 10, 18, 10, 12, 0, '#9c1f38');
      px.rect(g, 5, 10, 14, 12, '#2a1c30');
      px.rect(g, 6, 11, 12, 10, '#ffe89a');
      px.rect(g, 9, 11, 1, 10, '#2a1c30'); px.rect(g, 14, 11, 1, 10, '#2a1c30');
      px.rect(g, 3, 22, 18, 3, '#2a1c30');
      for (let y = 25; y < h; y++) {
        const half = 6 + Math.round(((y - 25) / (h - 25)) * 4);
        px.rect(g, 12 - half - 1, y, half * 2 + 2, 1, '#2a1c30');
        px.rect(g, 12 - half, y, half * 2, 1, Math.floor((y - 25) / 16) % 2 ? '#d83a48' : '#f4f8ff');
        px.rect(g, 12 + half - 2, y, 2, 1, Math.floor((y - 25) / 16) % 2 ? '#9c1f38' : '#b4c4de');
      }
      hit = { x: 5, y: 4, w: 14, h: h };
    } else if (theme === 'mountain') { // 바위 봉우리
      w = 38; h = rnd.int(100, 118); cv = px.canvas(w, h); g = cv.getContext('2d');
      px.tri(g, 0, h, w - 1, h, 16, 0, '#2a1c30');
      px.tri(g, 2, h, w - 3, h, 16, 3, '#5c6484');
      px.tri(g, 2, h, 14, h, 16, 3, '#7c84a4');
      px.tri(g, 10, 26, 22, 26, 16, 3, '#f4f8ff');
      px.tri(g, 8, 34, 15, 26, 12, 26, '#f4f8ff'); px.tri(g, 20, 26, 25, 36, 22, 26, '#f4f8ff');
      for (let i = 0; i < 9; i++) px.rect(g, rnd.int(10, 26), rnd.int(40, h - 6), rnd.int(2, 5), 1, '#474c62');
      hit = { x: 11, y: 8, w: 12, h: h };
    } else if (theme === 'pole') {     // 얼음 기둥
      w = 30; h = rnd.int(104, 122); cv = px.canvas(w, h); g = cv.getContext('2d');
      px.tri(g, 1, h, w - 2, h, 14, 0, '#243262');
      px.tri(g, 3, h, w - 4, h, 14, 3, '#84c8f0');
      px.tri(g, 3, h, 11, h, 14, 3, '#c4ecff');
      px.tri(g, 20, h, w - 4, h, 14, 3, '#5ca0dc');
      px.tri(g, 16, h, w - 2, h, 24, h - 40, '#84c8f0');
      px.tri(g, 0, h, 12, h, 5, h - 30, '#c4ecff');
      px.rect(g, 12, 20, 1, 30, '#ffffff'); px.rect(g, 10, 60, 1, 20, '#ffffff');
      hit = { x: 8, y: 8, w: 13, h: h };
    } else {                           // 큰 트리 (마을) / 큰 전나무 (숲)
      const tree = theme !== 'forest';
      w = 44; h = rnd.int(98, 120); cv = px.canvas(w, h); g = cv.getContext('2d');
      const mid = 22, top = tree ? 9 : 2, tiers = 5, th = (h - 8 - top) / tiers;
      px.rect(g, mid - 3, h - 9, 6, 9, '#5a3626');
      for (let r = 0; r < h - 8 - top; r++) {
        const tier = Math.floor(r / th), inT = r - tier * th;
        const half = Math.round(2 + inT * 0.5 + tier * 3.2);
        px.rect(g, mid - half - 1, top + r, half * 2 + 2, 1, '#10301c');
        px.rect(g, mid - half, top + r, half * 2, 1, inT < 2 ? '#f4f8ff' : tree ? '#2c8a50' : '#1d5a40');
        if (inT >= 2) px.rect(g, mid, top + r, half, 1, tree ? '#1d6e48' : '#144632');
      }
      if (tree) {
        const cols = ['#d83a48', '#ffd44f', '#5cc8f2', '#ff58a6'];
        for (let i = 0; i < 20; i++) {
          const y = rnd.int(top + 10, h - 14), half = Math.round(2 + ((y - top) / (h - top)) * 15);
          px.rect(g, mid + rnd.int(-half + 2, half - 3), y, 2, 2, rnd.pick(cols));
        }
        XS.spr(g, 'star', 0, mid - 4, 0);
      }
      hit = { x: 13, y: tree ? 12 : 8, w: 18, h: h };
    }
    volume(g, w, h);
    return { cv, w, h, hit };
  };

  // 지나가는 길의 작은 소품 (닿아도 아무 일 없음)
  XS.genDecor = function (rnd, theme) {
    const kind = theme === 'city' ? rnd.pick(['lamp', 'lamp', 'pine']) : theme === 'pole' ? rnd.pick(['cane', 'pine', 'gift']) : rnd.pick(['pine', 'pine', 'lamp', 'fence']);
    let cv, g;
    if (kind === 'lamp') {
      cv = px.canvas(9, 30); g = cv.getContext('2d');
      px.rect(g, 4, 8, 1, 22, '#2a1c30');
      px.rect(g, 2, 2, 5, 6, '#2a1c30'); px.rect(g, 3, 3, 3, 4, '#ffd44f');
      px.rect(g, 1, 1, 7, 1, '#f4f8ff');
    } else if (kind === 'fence') {
      cv = px.canvas(30, 9); g = cv.getContext('2d');
      for (let x = 1; x < 30; x += 6) { px.rect(g, x, 1, 2, 8, '#6c4028'); px.rect(g, x, 0, 2, 1, '#f4f8ff'); }
      px.rect(g, 0, 3, 30, 1, '#8c5c3c'); px.rect(g, 0, 6, 30, 1, '#8c5c3c');
    } else if (kind === 'cane') {
      cv = px.canvas(9, 22); g = cv.getContext('2d');
      for (let y = 3; y < 22; y++) px.rect(g, 2, y, 2, 1, Math.floor(y / 2) % 2 ? '#d83a48' : '#ffffff');
      px.rect(g, 3, 1, 3, 2, '#d83a48'); px.rect(g, 6, 2, 2, 4, '#ffffff'); px.rect(g, 2, 2, 1, 1, '#ffffff');
    } else if (kind === 'gift') {
      cv = px.canvas(8, 8); g = cv.getContext('2d');
      XS.spr(g, 'present', rnd.int(0, 3), 0, 0);
    } else {
      const th = rnd.int(14, 24);
      cv = px.canvas(24, th + 2); g = cv.getContext('2d');
      XS.drawPine(g, 12, th + 1, th, theme === 'forest' ? '#1d5a40' : '#2c7a50', '#f4f8ff');
    }
    volume(g, cv.width, cv.height);
    return { cv, w: cv.width, h: cv.height };
  };
})();
