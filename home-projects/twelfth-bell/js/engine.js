// 열두 번째 종 — 규칙 엔진 (화면과 상관없는 순수 계산, 브라우저와 node 둘 다에서 돌아감)
(function (root) {
  'use strict';

  const DIR = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], W: [0, 0] };
  const CH = { a: 0, b: 1, c: 2 };
  const RED = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] };
  const BLUE = { '→': [1, 0], '←': [-1, 0], '↑': [0, -1], '↓': [0, 1] };

  // 지도 글자
  //  # 벽   (공백) 허공   . 바닥   S 시작   E 종(출구)
  //  a b c 발판   A B C 문(발판이 눌리면 열림)   1 2 3 반대 문(눌리면 닫힘)
  //  l m n 레버(밟을 때마다 a b c 를 켜고 끔)   o 상자   _ 구덩이(상자로 메움)
  //  > < ^ v 붉은 눈(지금의 나를 잡음)   → ← ↑ ↓ 푸른 빛(메아리를 지움)
  function parse(def) {
    const rows = def.map;
    const h = rows.length;
    const w = Math.max(...rows.map(r => [...r].length));
    const tiles = [];
    let start = null, exit = null;
    const boxes = [], emitters = [], plates = [], doors = [], levers = [], pits = [];
    for (let y = 0; y < h; y++) {
      const line = [...rows[y]];
      const row = [];
      for (let x = 0; x < w; x++) {
        const c = line[x] === undefined ? ' ' : line[x];
        let t = { t: 'floor' };
        if (c === '#') t = { t: 'wall' };
        else if (c === ' ') t = { t: 'void' };
        else if (c === 'S') { t = { t: 'floor', start: true }; start = { x, y }; }
        else if (c === 'E') { t = { t: 'exit' }; exit = { x, y }; }
        else if ('abc'.includes(c)) { t = { t: 'plate', ch: CH[c] }; plates.push({ x, y, ch: CH[c] }); }
        else if ('ABC'.includes(c)) { t = { t: 'door', ch: CH[c.toLowerCase()] }; doors.push({ x, y, ch: CH[c.toLowerCase()], inv: false }); }
        else if ('123'.includes(c)) { t = { t: 'idoor', ch: +c - 1 }; doors.push({ x, y, ch: +c - 1, inv: true }); }
        else if ('lmn'.includes(c)) { t = { t: 'lever', ch: 'lmn'.indexOf(c) }; levers.push({ x, y, ch: 'lmn'.indexOf(c) }); }
        else if (c === 'o') { t = { t: 'floor' }; boxes.push({ x, y }); }
        else if (c === '_') { t = { t: 'pit' }; pits.push({ x, y }); }
        else if (RED[c] || BLUE[c]) {
          const blue = !!BLUE[c];
          const d = blue ? BLUE[c] : RED[c];
          t = { t: 'emitter', blue, dx: d[0], dy: d[1] };
          const key = x + ',' + y;
          const ctrl = def.ctrl && def.ctrl[key] !== undefined ? CH[def.ctrl[key]] : -1;
          t.ctrl = ctrl;
          emitters.push({ x, y, blue, dx: d[0], dy: d[1], ctrl });
        }
        row.push(t);
      }
      tiles.push(row);
    }
    if (!start || !exit) throw new Error('지도에 S 또는 E 가 없어요: ' + def.id);
    return { def, id: def.id, w, h, tiles, start, exit, boxes, emitters, plates, doors, levers, pits, L: def.L, E: def.E };
  }

  function tileAt(lv, x, y) {
    if (y < 0 || y >= lv.h || x < 0 || x >= lv.w) return { t: 'void' };
    return lv.tiles[y][x];
  }

  function initState(lv, nActors) {
    const actors = [];
    for (let i = 0; i < nActors; i++) actors.push({ x: lv.start.x, y: lv.start.y, alive: true, dir: 'D', moved: false });
    return {
      t: 0,
      actors,
      boxes: lv.boxes.map(b => ({ x: b.x, y: b.y, alive: true })),
      filled: {},
      levers: [false, false, false],
      caught: false,
      won: false,
      events: [],
    };
  }

  function clone(s) {
    return {
      t: s.t,
      actors: s.actors.map(a => ({ x: a.x, y: a.y, alive: a.alive, dir: a.dir, moved: false })),
      boxes: s.boxes.map(b => ({ x: b.x, y: b.y, alive: b.alive })),
      filled: Object.assign({}, s.filled),
      levers: s.levers.slice(),
      caught: false,
      won: false,
      events: [],
    };
  }

  function boxAt(s, x, y) {
    for (let i = 0; i < s.boxes.length; i++) { const b = s.boxes[i]; if (b.alive && b.x === x && b.y === y) return i; }
    return -1;
  }
  function actorAt(s, x, y) {
    for (let i = 0; i < s.actors.length; i++) { const a = s.actors[i]; if (a.alive && a.x === x && a.y === y) return i; }
    return -1;
  }
  function occupied(s, x, y) { return boxAt(s, x, y) >= 0 || actorAt(s, x, y) >= 0; }

  function channelActive(lv, s, ch) {
    if (s.levers[ch]) return true;
    for (const p of lv.plates) {
      if (p.ch !== ch) continue;
      if (occupied(s, p.x, p.y)) return true;
    }
    return false;
  }

  // 문이 지금 열려 있는지 (안에 무언가 있으면 닫히지 못하고 열린 채로 있음)
  function doorOpen(lv, s, x, y) {
    const t = tileAt(lv, x, y);
    if (t.t !== 'door' && t.t !== 'idoor') return true;
    if (occupied(s, x, y)) return true;
    const on = channelActive(lv, s, t.ch);
    return t.t === 'door' ? on : !on;
  }

  function isPitOpen(lv, s, x, y) {
    return tileAt(lv, x, y).t === 'pit' && !s.filled[x + ',' + y];
  }

  // 사람(지금의 나·메아리)이 그 칸 바닥에 설 수 있는지 (상자는 따로 봄)
  function groundOk(lv, s, x, y) {
    const t = tileAt(lv, x, y);
    if (t.t === 'wall' || t.t === 'void' || t.t === 'emitter') return false;
    if (t.t === 'pit') return !!s.filled[x + ',' + y];
    if (t.t === 'door' || t.t === 'idoor') return doorOpen(lv, s, x, y);
    return true;
  }

  // 상자가 그 칸으로 갈 수 있는지 (열린 구덩이면 빠져서 메움)
  function boxCanEnter(lv, s, x, y) {
    const t = tileAt(lv, x, y);
    if (t.t === 'wall' || t.t === 'void' || t.t === 'emitter') return false;
    if (occupied(s, x, y)) return false;
    if (t.t === 'pit') return true;
    if (t.t === 'door' || t.t === 'idoor') return doorOpen(lv, s, x, y);
    return true;
  }

  // 빛줄기 계산. 붉은 눈: 지금의 나를 잡음(상자·문·벽·살아 있는 메아리가 막음)
  // 푸른 빛: 메아리를 지움(상자·문·벽·지금의 나가 막음, 내 칸의 메아리는 지켜 줌)
  function beams(lv, s) {
    const P = s.actors.length - 1;
    const out = [];
    for (const e of lv.emitters) {
      if (e.ctrl >= 0 && channelActive(lv, s, e.ctrl)) { out.push({ e, cells: [], off: true }); continue; }
      const cells = [];
      let x = e.x + e.dx, y = e.y + e.dy;
      let hit = null;
      for (let n = 0; n < 64; n++) {
        const t = tileAt(lv, x, y);
        if (t.t === 'wall' || t.t === 'void' || t.t === 'emitter') { hit = { x, y, what: 'wall' }; break; }
        if ((t.t === 'door' || t.t === 'idoor') && !doorOpen(lv, s, x, y)) { hit = { x, y, what: 'door' }; break; }
        if (boxAt(s, x, y) >= 0) { hit = { x, y, what: 'box' }; break; }
        const pl = s.actors[P];
        if (e.blue) {
          if (pl.alive && pl.x === x && pl.y === y) { hit = { x, y, what: 'player' }; break; }
          cells.push({ x, y });
        } else {
          let echo = false;
          for (let i = 0; i < P; i++) { const a = s.actors[i]; if (a.alive && a.x === x && a.y === y) echo = true; }
          if (echo) { hit = { x, y, what: 'echo' }; break; }
          cells.push({ x, y });
          if (pl.x === x && pl.y === y) { hit = { x, y, what: 'player' }; break; }
        }
        x += e.dx; y += e.dy;
      }
      out.push({ e, cells, hit, off: false });
    }
    return out;
  }

  // 한 박자 진행. actions[i] 는 i 번째 존재의 행동 (마지막이 지금의 나)
  function step(lv, prev, actions) {
    const s = clone(prev);
    const n = s.actors.length;
    for (let i = 0; i < n; i++) {
      const a = s.actors[i];
      if (!a.alive) continue;
      const act = actions[i] || 'W';
      if (act === 'W') continue;
      const d = DIR[act];
      if (!d) continue;
      a.dir = act;
      const nx = a.x + d[0], ny = a.y + d[1];
      if (!groundOk(lv, s, nx, ny)) { s.events.push({ type: 'bump', i, x: nx, y: ny }); continue; }
      const bi = boxAt(s, nx, ny);
      if (bi >= 0) {
        const bx = nx + d[0], by = ny + d[1];
        if (!boxCanEnter(lv, s, bx, by)) { s.events.push({ type: 'bump', i, x: nx, y: ny, box: true }); continue; }
        const b = s.boxes[bi];
        b.x = bx; b.y = by;
        s.events.push({ type: 'push', i, box: bi, x: bx, y: by });
        if (isPitOpen(lv, s, bx, by)) {
          s.filled[bx + ',' + by] = true;
          b.alive = false;
          s.events.push({ type: 'fill', box: bi, x: bx, y: by });
        }
      }
      a.x = nx; a.y = ny; a.moved = true;
      s.events.push({ type: 'move', i });
      const t = tileAt(lv, nx, ny);
      if (t.t === 'lever') {
        s.levers[t.ch] = !s.levers[t.ch];
        s.events.push({ type: 'lever', i, ch: t.ch, on: s.levers[t.ch], x: nx, y: ny });
      }
    }
    s.t = prev.t + 1;

    // 푸른 빛: 메아리를 지움 (지운 뒤 발판·문이 바뀔 수 있으니 될 때까지 반복)
    for (let guard = 0; guard < 8; guard++) {
      let erased = false;
      for (const bm of beams(lv, s)) {
        if (!bm.e.blue || bm.off) continue;
        for (const c of bm.cells) {
          for (let i = 0; i < n - 1; i++) {
            const a = s.actors[i];
            if (a.alive && a.x === c.x && a.y === c.y) {
              a.alive = false; erased = true;
              s.events.push({ type: 'erase', i, x: a.x, y: a.y });
            }
          }
        }
      }
      if (!erased) break;
    }
    // 붉은 눈: 지금의 나를 잡음
    const P = s.actors[n - 1];
    for (const bm of beams(lv, s)) {
      if (bm.e.blue || bm.off) continue;
      if (bm.hit && bm.hit.what === 'player') { s.caught = true; s.events.push({ type: 'caught', x: P.x, y: P.y }); }
    }
    if (!s.caught && P.x === lv.exit.x && P.y === lv.exit.y) { s.won = true; s.events.push({ type: 'won' }); }

    // 발판·문 변화 이벤트 (소리용)
    for (let ch = 0; ch < 3; ch++) {
      const a0 = channelActive(lv, prev, ch), a1 = channelActive(lv, s, ch);
      if (a0 !== a1) s.events.push({ type: 'channel', ch, on: a1 });
    }
    return s;
  }

  // 메아리 기록들 + 지금 고리의 행동으로 모든 박자 상태를 계산
  function simulate(lv, echoes, cur) {
    let s = initState(lv, echoes.length + 1);
    const states = [s];
    for (let t = 0; t < cur.length; t++) {
      const acts = echoes.map(e => e[t] || 'W');
      acts.push(cur[t]);
      s = step(lv, s, acts);
      states.push(s);
      if (s.won) break;
    }
    return states;
  }

  // 지금의 나가 기다리기만 한다고 할 때, 메아리들이 앞으로 지나갈 길 (미리보기)
  function forecast(lv, echoes, cur) {
    if (!echoes.length) return [];
    const pad = cur.slice();
    while (pad.length < lv.L) pad.push('W');
    const st = simulate(lv, echoes, pad);
    const paths = echoes.map(() => []);
    for (let t = cur.length; t < st.length; t++) {
      st[t].actors.forEach((a, i) => { if (i < echoes.length) paths[i].push({ x: a.x, y: a.y, alive: a.alive }); });
    }
    return paths;
  }

  // 메아리 없이(한 고리 안에서) 풀리는지 너비 우선 탐색 — 지도 검사용
  function solvableAlone(lv) {
    const s0 = initState(lv, 1);
    const key = s => s.actors[0].x + ',' + s.actors[0].y + '|' + s.boxes.map(b => b.alive ? b.x + ',' + b.y : 'x').join(';') + '|' + s.levers.join('') + '|' + Object.keys(s.filled).sort().join(';');
    let frontier = [s0];
    const seen = new Set([key(s0)]);
    for (let t = 0; t < lv.L; t++) {
      const next = [];
      for (const s of frontier) {
        for (const a of 'UDLRW') {
          const n = step(lv, s, [a]);
          if (n.caught) continue;
          if (n.won) return true;
          const k = key(n);
          if (seen.has(k)) continue;
          seen.add(k);
          next.push(n);
        }
      }
      frontier = next;
    }
    return false;
  }

  const api = { DIR, parse, tileAt, initState, step, simulate, forecast, beams, channelActive, doorOpen, boxAt, actorAt, solvableAlone, isPitOpen };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(this);
