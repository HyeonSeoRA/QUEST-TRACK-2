// 설정과 기록을 브라우저에 저장
SP.store = (() => {
  const KEY = 'stellar-pulse-v1';
  const defaults = () => ({
    settings: {
      speed: 4.0, offset: 0, musicVol: 0.85, sfxVol: 0.45, hitsound: true,
      bgDim: 0.0, bloom: true, quality: 'high', showMs: true, laneCover: 0,
      keys: SP.config.DEFAULT_KEYS.slice(), shake: true,
    },
    mods: {},
    records: {},
    last: { song: 0, diff: 1 },
    seen: {},   // 본 이야기
    world: 2,   // 세계선 (1 쉬움 · 2 원래 난이도)
  });
  let data = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      data = Object.assign(defaults(), d);
      data.settings = Object.assign(defaults().settings, d.settings || {});
    }
  } catch (e) { /* 저장 데이터가 깨졌으면 새로 시작 */ }

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} };
  const rec = (song, diff) => (data.records[song] && data.records[song][diff]) || null;

  // 기록 등급: 0 없음, 1 실패, 2 NO FAIL 클리어, 3 클리어, 4 풀콤보, 5 올 퍼펙트, 6 올 스텔라
  function submit(song, diff, r) {
    data.records[song] = data.records[song] || {};
    const old = data.records[song][diff];
    const out = old ? Object.assign({}, old) : { score: 0, acc: 0, lamp: 0, combo: 0, plays: 0 };
    let isNew = false;
    out.plays = (out.plays || 0) + 1;
    if (!r.nofail && r.score > out.score) { out.score = r.score; out.acc = r.acc; isNew = true; }
    if (r.lamp > out.lamp) out.lamp = r.lamp;
    if (r.maxCombo > out.combo) out.combo = r.maxCombo;
    data.records[song][diff] = out;
    save();
    return { isNew, prev: old ? old.score : 0 };
  }
  return { get data() { return data; }, get settings() { return data.settings; }, save, rec, submit };
})();
