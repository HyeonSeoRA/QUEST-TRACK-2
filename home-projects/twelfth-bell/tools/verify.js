// 모든 단계가 풀리는지 검사: node tools/verify.js
// - 적어 둔 풀이(sol)를 그대로 돌려서 종에 닿는지
// - 메아리가 필요한 단계가 혼자서는 안 풀리는지
// 브라우저에서는 tools/verify.html 을 열면 같은 검사를 해요.
(function () {
const isNode = typeof module !== 'undefined' && module.exports && typeof require === 'function';
const Engine = isNode ? require('../js/engine.js') : window.Engine;
const LEVELS = isNode ? require('../js/levels.js') : window.LEVELS;
const lines = [];
const out = m => { lines.push(m); if (isNode) console.log(m); };
const only = !isNode && new URLSearchParams(location.search).get('only');

// 메아리 k 개 + 지금의 나가 모두 마음대로 움직인다고 치고 너비 우선 탐색.
// (붉은 눈에 대한 '기록 고리' 제약은 무시하므로 실제보다 쉬운 쪽 — 이걸로도 안 풀리면 정말 안 풀림)
function solvableWith(lv, k, cap = 4e6) {
  const n = k + 1;
  const s0 = Engine.initState(lv, n);
  const key = s => s.actors.map(a => a.alive ? a.x + ',' + a.y : 'x').join(' ') + '|' + s.boxes.map(b => b.alive ? b.x + ',' + b.y : 'x').join(';') + '|' + s.levers.join('') + '|' + Object.keys(s.filled).sort().join(';');
  let frontier = [s0];
  const seen = new Map([[key(s0), null]]);
  const combos = [];
  const A = 'UDLRW';
  const total = Math.pow(5, n);
  for (let c = 0; c < total; c++) { const acts = []; let v = c; for (let i = 0; i < n; i++) { acts.push(A[v % 5]); v = Math.floor(v / 5); } combos.push(acts); }
  for (let t = 0; t < lv.L; t++) {
    const next = [];
    for (const s of frontier) {
      for (const acts of combos) {
        const ns = Engine.step(lv, s, acts);
        if (ns.caught) continue;
        if (ns.won) {
          // 풀이 되짚기: 고리마다 행동 문자열
          const seq = [acts];
          let pk = key(s);
          while (seen.get(pk)) { const e = seen.get(pk); seq.unshift(e.acts); pk = e.prev; }
          const loops = [];
          for (let i = 0; i < n; i++) loops.push(seq.map(a => a[i]).join('').replace(/W+$/, ''));
          return { ok: true, t: t + 1, loops };
        }
        const kk = key(ns);
        if (seen.has(kk)) continue;
        seen.set(kk, { prev: key(s), acts });
        if (seen.size > cap) return { ok: null };
        next.push(ns);
      }
    }
    frontier = next;
  }
  return { ok: false };
}

const design = !isNode && new URLSearchParams(location.search).get('design');
if (design) {
  const def = LEVELS.list.find(d => d.id === design);
  const lv = Engine.parse(def);
  for (let k = 0; k <= Math.min(def.E, 2); k++) {
    const r = solvableWith(lv, k);
    out('메아리 ' + k + ': ' + (r.ok ? r.t + '박 ' + JSON.stringify(r.loops) : r.ok === null ? '너무 많음' : '안 풀림'));
    if (r.ok) break;
  }
}
let bad = 0;
if (!design) for (const def of LEVELS.list) {
  if (only && def.id !== only) continue;
  const lv = Engine.parse(def);
  const sol = def.sol;
  const echoes = sol.slice(0, -1).map(s => [...s]);
  const cur = [...sol[sol.length - 1]];
  const problems = [];
  if (echoes.length > def.E) problems.push(`메아리 ${echoes.length}개 > 한도 ${def.E}`);
  sol.forEach((s, i) => { if (s.length > def.L) problems.push(`${i + 1}번째 고리 길이 ${s.length} > ${def.L}`); });
  // 메아리 기록도 실제로 그 고리에서 만들어질 수 있는지(잡히지 않는지) 확인
  for (let k = 0; k < sol.length; k++) {
    const st = Engine.simulate(lv, sol.slice(0, k).map(s => [...s]), [...sol[k]]);
    const c = st.findIndex(s => s.caught);
    if (c >= 0) problems.push(`${k + 1}번째 고리 ${c}박에서 붉은 눈에 잡힘`);
    if (k < sol.length - 1 && st[st.length - 1].won) problems.push(`${k + 1}번째 고리에서 이미 클리어(메아리 덜 써도 됨)`);
  }
  const st = Engine.simulate(lv, echoes, cur);
  const last = st[st.length - 1];
  if (!last.won) problems.push('풀이로 종에 닿지 못함 (마지막 위치 ' + JSON.stringify(last.actors[last.actors.length - 1]) + ')');
  if (def.E > 0 && echoes.length > 0 && Engine.solvableAlone(lv)) problems.push('메아리 없이도 풀림');
  const need = echoes.length;
  if (need >= 2 && need - 1 <= 2) {
    const r = solvableWith(lv, need - 1);
    if (r.ok) problems.push(`메아리 ${need - 1}개로도 풀림 (${r.t}박)`);
    if (r.ok === null) problems.push(`메아리 ${need - 1}개 검사: 상태가 너무 많아 중단`);
  }
  const steps = sol.reduce((n, s) => n + s.length, 0);
  out(`${problems.length ? '✗' : '✓'} ${def.id} ${def.name.padEnd(10)} 메아리 ${echoes.length}/${def.E}  걸음 ${steps}  L=${def.L}` + (problems.length ? '\n    ' + problems.join('\n    ') : ''));
  if (problems.length) bad++;
}
out(bad ? '\n문제 ' + bad + '개' : '\n모두 통과');
if (isNode) process.exit(bad ? 1 : 0);
else document.getElementById('out').textContent = lines.join('\n');
})();
