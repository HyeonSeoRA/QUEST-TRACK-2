/* 에셋 — 스프라이트 시트 4종(기본 그림)을 불러와서, 색조·크기 조합(스킨)으로 여러 적을 만들어요 */
// 화면 설정: 보이는 영역을 넓혀서 캐릭터가 화면에서 더 작게 보여요 (같은 그림, 더 넓은 시야)
const VIEW = Object.freeze({ W: 427, H: 240, HORIZON: 149, LANE_MIN: 171, LANE_MAX: 227, S: 240 / 180 });

const Assets = (function () {
  'use strict';
  const BASE_DIR = 'assets/images/';
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // 기본 그림: anims 는 이름 → [프레임 수, fps, 반복(1/0)]
  const BASES = {
    hero: {
      dir: 'luizmelo-martial-hero-martial-hero', pre: 'martial-hero', fw: 130, fh: 71, cx: 30, foot: 70, bodyH: 52,
      anims: { idle: [8, 10, 1], run: [8, 14, 1], jump: [2, 10, 1], fall: [2, 10, 1], attack: [6, 14, 0], attack_2: [6, 14, 0], hit: [4, 12, 0], hit_2: [4, 12, 0], death: [6, 10, 0] },
      vars: { w: 'flash', c: '#6af0ff', o: '#ff8a1c', r: 'redtell', g: '#ffe27a', k: '#0a0612', amb: '#000000', lit: '#ffb060' }
    },
    huntress: {
      dir: 'luizmelo-huntress-huntress', pre: 'huntress', fw: 91, fh: 66, cx: 42, foot: 66, bodyH: 42,
      anims: { idle: [8, 10, 1], run: [8, 14, 1], jump: [2, 10, 1], fall: [2, 10, 1], attack: [5, 14, 0], attack_2: [5, 14, 0], attack_3: [7, 14, 0], hit: [3, 12, 0], death: [8, 10, 0] },
      vars: { w: 'flash', r: 'redtell', k: '#0a0612', amb: '#000000', lit: '#ffb060' }
    },
    knight: {
      dir: 'luizmelo-martial-hero-2-martial-hero-2', pre: 'martial-hero-2', fw: 117, fh: 87, cx: 28, foot: 85, bodyH: 56,
      anims: { idle: [4, 10, 1], run: [8, 14, 1], jump: [2, 10, 1], fall: [2, 10, 1], attack: [4, 14, 0], attack_2: [4, 14, 0], hit: [3, 12, 0], death: [7, 10, 0] },
      vars: { w: 'flash', r: 'redtell', k: '#0a0612', amb: '#000000', lit: '#ffb060' }
    },
    elite: {
      dir: 'luizmelo-martial-hero-3-martial-hero-3', pre: 'martial-hero-3', fw: 126, fh: 126, cx: 68, foot: 82, bodyH: 39,
      anims: { idle: [10, 10, 1], run: [8, 14, 1], jump: [3, 10, 1], fall: [3, 10, 1], attack: [7, 14, 0], attack_2: [6, 14, 0], attack_3: [9, 14, 0], hit: [3, 12, 0], death: [11, 10, 0] },
      vars: { w: 'flash', r: 'redtell', k: '#0a0612', amb: '#000000', lit: '#ffb060' }
    }
  };

  // 스킨: 같은 그림을 다른 색(tint)과 크기(scale)로
  const SKINS = {
    hero: { base: 'hero', scale: 1 },
    shadow: { base: 'hero', scale: 1, tone: { h: 275, s: 1.7, b: 0.5, c: 1.25, mix: 0.12 } },
    grunt: { base: 'huntress', scale: 1, tone: { h: 262, s: 1.5, b: 0.9 } },
    runner: { base: 'huntress', scale: 1, tone: { h: 352, s: 2.0, b: 1.0 } },
    archer: { base: 'huntress', scale: 1, tone: { h: 135, s: 1.6, b: 0.9 } },
    blade: { base: 'knight', scale: 1, tone: { h: 4, s: 1.8, b: 0.8 } },
    guard: { base: 'knight', scale: 1, tone: { h: 212, s: 1.6, b: 1.0 } },
    bomber: { base: 'knight', scale: 1, tone: { h: 28, s: 2.2, b: 1.05 } },
    brute: { base: 'elite', scale: 2, tone: { h: 282, s: 1.3, b: 0.75 } },
    ogre: { base: 'elite', scale: 2, tone: { h: 292, s: 1.2, b: 0.55 } },
    twinA: { base: 'huntress', scale: 2, tone: { h: 355, s: 2.0, b: 1.0 } },
    twinB: { base: 'huntress', scale: 2, tone: { h: 214, s: 2.0, b: 1.05 } },
    general: { base: 'knight', scale: 2, tone: { h: 222, s: 1.3, b: 0.9 } },
    monk: { base: 'knight', scale: 2, tone: { h: 18, s: 2.4, b: 1.1 } },
    lord: { base: 'elite', scale: 3, tone: { h: 0, s: 2.3, b: 0.85 } }
  };

  const bases = {};          // 기본 그림 시트: bases[base].raw[anim], .w/.c/... 변형
  const skinSheets = {};     // 색조 입힌 시트: skinSheets[skin][anim]
  const imgCache = {};

  function loadImg(src) {
    if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('그림을 불러오지 못했어요: ' + src));
      i.src = src;
    });
    return imgCache[src];
  }
  function recolor(img, color) {      // 한 가지 색으로 칠한 실루엣(번쩍임용)
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  // 번쩍임/경고색: 단색 덩어리 대신 원래 그림의 무늬를 살린 채 밝기·색만 키워요
  function variant(img, spec) {
    if (spec === 'flash' || spec === 'redtell') {
      if (!FILTER_OK) return recolor(img, spec === 'flash' ? '#ffffff' : '#ff2a2a');
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d');
      x.filter = spec === 'flash' ? 'brightness(2.6) saturate(0.35) contrast(0.9)' : 'sepia(1) hue-rotate(-52deg) saturate(7) brightness(1.15)';
      x.drawImage(img, 0, 0); x.filter = 'none';
      return c;
    }
    return recolor(img, spec);
  }
  // 색상 회전 필터: 원래 그림의 명암과 질감을 살린 채 색만 옮겨요. (sepia 로 한 색조로 모은 뒤 목표 색상으로 돌려요)
  const FILTER_OK = (function () { try { return 'filter' in document.createElement('canvas').getContext('2d'); } catch (e) { return false; } })();
  function colorize(img, t) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    if (!FILTER_OK) { x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'hsla(' + t.h + ',60%,35%,0.45)'; x.fillRect(0, 0, c.width, c.height); return c; }
    x.filter = 'sepia(1) hue-rotate(' + (t.h - 38) + 'deg) saturate(' + t.s + ') brightness(' + t.b + ') contrast(' + (t.c || 1.08) + ')';
    x.drawImage(img, 0, 0);
    // 원래 그림의 색을 조금 섞어서 단조롭지 않게
    x.filter = 'hue-rotate(' + (t.h - 12) + 'deg) saturate(1.1) brightness(' + t.b + ')';
    x.globalAlpha = t.mix === undefined ? 0.28 : t.mix;
    x.drawImage(img, 0, 0);
    x.globalAlpha = 1; x.filter = 'none';
    return c;
  }

  async function load(onProgress) {
    const jobs = []; let done = 0, total = 0;
    for (const bk of Object.keys(BASES)) total += Object.keys(BASES[bk].anims).length;
    for (const bk of Object.keys(BASES)) {
      const d = BASES[bk];
      bases[bk] = { raw: {} };
      for (const v of Object.keys(d.vars)) bases[bk][v] = {};
      for (const an of Object.keys(d.anims)) {
        const src = BASE_DIR + d.dir + '/' + d.pre + '_' + an + '.png';
        jobs.push(loadImg(src).then(img => {
          bases[bk].raw[an] = img;
          for (const v of Object.keys(d.vars)) bases[bk][v][an] = variant(img, d.vars[v]);
          done++; if (onProgress) onProgress(done / total);
        }));
      }
    }
    await Promise.all(jobs);
    for (const sk of Object.keys(SKINS)) {
      const s = SKINS[sk]; skinSheets[sk] = {};
      for (const an of Object.keys(BASES[s.base].anims)) skinSheets[sk][an] = s.tone ? colorize(bases[s.base].raw[an], s.tone) : bases[s.base].raw[an];
    }
  }

  // 스킨/변형/동작에 맞는 시트 그림
  function sheet(skin, v, an) {
    const s = SKINS[skin];
    if (v === 'n') return skinSheets[skin][an];
    const b = bases[s.base];
    return (b[v] || b.w)[an];
  }

  // 부드러운 빛 번짐 (가산 합성으로 겹쳐 그려요)
  const glowCache = {};
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function glow(color) {
    if (glowCache[color]) return glowCache[color];
    const S = 64, c = document.createElement('canvas');
    c.width = S; c.height = S;
    const x = c.getContext('2d'), [r, g, b] = rgb(color);
    const gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
    gr.addColorStop(0.25, 'rgba(' + r + ',' + g + ',' + b + ',0.62)');
    gr.addColorStop(0.55, 'rgba(' + r + ',' + g + ',' + b + ',0.2)');
    gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    glowCache[color] = c;
    return c;
  }
  function rgbaOf(hex, a) { const q = rgb(hex); return 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + a + ')'; }
  // 부드럽게 늘려서 그려요 (도트 캐릭터는 선명하게, 빛은 매끄럽게)
  function glowAt(c, color, x, y, w, h) {
    const prev = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(glow(color), x, y, w, h);
    c.imageSmoothingEnabled = prev;
  }
  let shadowSpr = null;
  function shadowAt(c, x, y, rx, ry, alpha) {
    if (!shadowSpr) {
      shadowSpr = document.createElement('canvas'); shadowSpr.width = 48; shadowSpr.height = 24;
      const sx = shadowSpr.getContext('2d'), gr = sx.createRadialGradient(24, 12, 0, 24, 12, 24);
      gr.addColorStop(0, 'rgba(6,2,14,0.85)'); gr.addColorStop(0.5, 'rgba(6,2,14,0.45)'); gr.addColorStop(1, 'rgba(6,2,14,0)');
      sx.save(); sx.translate(0, 12); sx.scale(1, 0.5); sx.translate(0, -12); sx.fillStyle = gr; sx.fillRect(0, 0, 48, 24); sx.restore();
    }
    const prev = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true;
    const pa = c.globalAlpha; c.globalAlpha = pa * (alpha === undefined ? 1 : alpha);
    c.drawImage(shadowSpr, x - rx, y - ry, rx * 2, ry * 2);
    c.globalAlpha = pa; c.imageSmoothingEnabled = prev;
  }

  // 장소의 분위기에 맞춰 캐릭터에 입힐 색조(amb)와 불빛(lit) 변형을 다시 만들어요
  function setLighting(amb, lit) {
    for (const bk of Object.keys(BASES)) {
      for (const an of Object.keys(BASES[bk].anims)) {
        const raw = bases[bk].raw[an];
        bases[bk].amb[an] = recolor(raw, amb);
        bases[bk].lit[an] = recolor(raw, lit);
      }
    }
  }

  return { BASES, SKINS, load, sheet, setLighting, glow, glowAt, shadowAt, rgb, rgbaOf, FILTER_OK, BAYER };
})();
