// 성장 기록: 러너 레벨·칭호, 업적, 노트 색 스킨, 오늘의 신호, 통계
// 모두 '보상'만 주고 게임 난이도에는 영향을 주지 않아요.
SP.progress = (() => {
  const P = () => {
    const d = SP.store.data;
    if (!d.profile) d.profile = {};
    const p = d.profile;
    p.xp = p.xp || 0;
    p.skin = p.skin || 'neon';
    p.ach = p.ach || {};
    p.daily = p.daily || {};
    p.stats = Object.assign({ plays: 0, clears: 0, fails: 0, notes: 0, time: 0, maxCombo: 0, fc: 0, stellar: 0, perfect: 0, great: 0, good: 0, miss: 0 }, p.stats || {});
    return p;
  };

  // ---------- 레벨 ----------
  const MAX_LV = 50;
  const need = (lv) => 150 + lv * 50; // lv → lv+1 에 필요한 XP
  function levelOf(xp) {
    let lv = 1, rest = xp;
    while (lv < MAX_LV && rest >= need(lv)) { rest -= need(lv); lv++; }
    return { lv, cur: rest, next: lv >= MAX_LV ? 0 : need(lv) };
  }
  const TITLES = [
    [1, '견습 러너'], [3, '신호 추적자'], [6, '궤도 비행사'], [10, '성운 항해사'],
    [15, '펄서 조율사'], [20, '은하 횡단자'], [30, '지평선 돌파자'], [40, '세계선 관측자'],
  ];
  const titleOf = (lv) => TITLES.filter((t) => lv >= t[0]).pop()[1];

  // ---------- 스킨 (줄 색만 바뀌어요) ----------
  const SKINS = [
    { id: 'neon', name: '네온', colors: ['#2ef2ff', '#a06bff', '#a06bff', '#2ef2ff'], lv: 1 },
    { id: 'solar', name: '솔라', colors: ['#ffc34d', '#ff6a3d', '#ff6a3d', '#ffc34d'], lv: 3 },
    { id: 'aurora', name: '오로라', colors: ['#6dffb0', '#2ef2ff', '#2ef2ff', '#6dffb0'], lv: 6 },
    { id: 'sakura', name: '사쿠라', colors: ['#ff9bd2', '#fff2fa', '#fff2fa', '#ff9bd2'], lv: 10 },
    { id: 'prism', name: '프리즘', colors: ['#ff4f6e', '#ffd84f', '#4fff9b', '#4fb8ff'], lv: 15 },
    { id: 'eclipse', name: '일식', colors: ['#ffe27a', '#ff3d3d', '#ff3d3d', '#ffe27a'], ach: 'ch3' },
    { id: 'void', name: '보이드', colors: ['#ffffff', '#7a1cff', '#7a1cff', '#ffffff'], ach: 'as' },
    { id: 'glitch', name: '글리치', colors: ['#00f0ff', '#ff2a55', '#00f0ff', '#ff2a55'], ach: 'comeback' },
  ];
  const skinOpen = (s) => (s.ach ? !!P().ach[s.ach] : levelOf(P().xp).lv >= s.lv);
  const skinLock = (s) => {
    if (!s.ach) return 'LV ' + s.lv;
    const a = ACH.find((x) => x.id === s.ach);
    return a.secret && !P().ach[a.id] ? '숨겨진 업적' : '업적 「' + a.name + '」';
  };
  function applySkin() {
    const s = SKINS.find((x) => x.id === P().skin && skinOpen(x)) || SKINS[0];
    SP.world.setLaneColors(s.colors);
  }
  function setSkin(id) {
    const s = SKINS.find((x) => x.id === id);
    if (!s || !skinOpen(s)) return false;
    P().skin = id; SP.store.save(); applySkin();
    return true;
  }

  // ---------- 업적 ----------
  const songsOf = (ch) => SP.SONGS.filter((s) => !ch || s.chapter === ch);
  const clearedSong = (s) => { const r = SP.store.data.records[s.id]; return !!(r && Object.values(r).some((x) => x.lamp >= 3)); };
  const clr = (c) => c.res && !c.res.failed && c.res.lamp >= 3;
  const ACH = [
    { id: 'first_play', icon: '📡', name: '첫 신호', desc: '처음으로 곡을 플레이하기', xp: 30, test: (c) => c.st.plays >= 1 },
    { id: 'first_clear', icon: '🔧', name: '신호 복구', desc: '곡을 처음으로 클리어하기', xp: 60, test: clr },
    { id: 'fc', icon: '🔗', name: '끊김 없는 신호', desc: 'FULL COMBO 달성', xp: 120, test: (c) => clr(c) && c.res.lamp >= 4 },
    { id: 'ap', icon: '✨', name: '완벽한 동기화', desc: 'ALL PERFECT 달성', xp: 250, test: (c) => clr(c) && c.res.lamp >= 5 },
    { id: 'as', icon: '🌟', name: '별빛 그 자체', desc: 'ALL STELLAR 달성 (보이드 스킨)', xp: 500, test: (c) => clr(c) && c.res.lamp >= 6 },
    { id: 'c100', icon: '➰', name: '100 콤보', desc: '한 곡에서 100 콤보', xp: 40, test: (c) => c.res && c.res.maxCombo >= 100 },
    { id: 'c500', icon: '➿', name: '500 콤보', desc: '한 곡에서 500 콤보', xp: 150, test: (c) => c.res && c.res.maxCombo >= 500 },
    { id: 'c1000', icon: '♾', name: '1000 콤보', desc: '한 곡에서 1000 콤보', xp: 400, test: (c) => c.res && c.res.maxCombo >= 1000 },
    { id: 'rank_s', icon: '🅢', name: 'S 랭크', desc: 'S 랭크 이상으로 클리어', xp: 100, test: (c) => clr(c) && c.res.score >= 970000 },
    { id: 'rank_sss', icon: '👑', name: 'SSS 랭크', desc: 'SSS 랭크로 클리어', xp: 300, test: (c) => clr(c) && c.res.score >= 995000 },
    { id: 'hard_clear', icon: '🔥', name: '고난도 신호', desc: 'HARD 난이도 클리어', xp: 80, test: (c) => clr(c) && c.res.diffIdx >= 1 },
    { id: 'stellar_clear', icon: '💠', name: '스텔라 러너', desc: 'STELLAR 난이도 클리어', xp: 150, test: (c) => clr(c) && c.res.diffIdx === 2 },
    { id: 'w2_stellar', icon: '🌀', name: '두 번째 세계의 증인', desc: '제 2 세계선 STELLAR 클리어', xp: 300, test: (c) => clr(c) && c.res.diffIdx === 2 && c.res.world === 2 },
    { id: 'ch1', icon: '☀', name: '태양계 졸업', desc: '1장 곡을 모두 클리어', xp: 120, test: () => songsOf(1).every(clearedSong) },
    { id: 'ch2', icon: '🌌', name: '은하 횡단', desc: '2장 곡을 모두 클리어', xp: 180, test: () => songsOf(2).every(clearedSong) },
    { id: 'ch3', icon: '🕳', name: '지평선 너머', desc: '3장 곡을 클리어 (일식 스킨)', xp: 250, test: () => songsOf(3).every(clearedSong) },
    { id: 'epilogue', icon: '📖', name: '신호의 끝', desc: '마지막 이야기를 보기', xp: 100, test: () => !!SP.store.data.seen.epilogue },
    { id: 'comeback', icon: '🩹', name: '기사회생', desc: '게이지 10 이하에서 살아남아 클리어 (글리치 스킨)', xp: 200, secret: true, test: (c) => clr(c) && !c.res.nofail && c.res.minGauge <= 10 },
    { id: 'blind', icon: '🙈', name: '보지 않고 듣는다', desc: 'HIDDEN 이나 SUDDEN 을 켜고 클리어', xp: 150, test: (c) => clr(c) && (c.res.mods.hidden || c.res.mods.sudden) },
    { id: 'mirror_mod', icon: '🪞', name: '거울 나라', desc: 'MIRROR 모드로 클리어', xp: 80, secret: true, test: (c) => clr(c) && c.res.mods.mirror },
    { id: 'notes10k', icon: '🎯', name: '만 개의 별', desc: '노트를 모두 10,000개 치기', xp: 200, test: (c) => c.st.notes >= 10000 },
    { id: 'notes50k', icon: '🌠', name: '오만 개의 별', desc: '노트를 모두 50,000개 치기', xp: 500, test: (c) => c.st.notes >= 50000 },
    { id: 'plays30', icon: '🔁', name: '단골 러너', desc: '30번 플레이', xp: 150, test: (c) => c.st.plays >= 30 },
    { id: 'hour1', icon: '⏱', name: '한 시간의 비행', desc: '모두 합쳐 1시간 플레이', xp: 200, test: (c) => c.st.time >= 3600 },
    { id: 'daily1', icon: '📅', name: '오늘의 신호', desc: '오늘의 신호를 처음 완료', xp: 50, test: (c) => Object.keys(c.p.daily).length >= 1 },
    { id: 'daily7', icon: '🗓', name: '7일의 신호', desc: '오늘의 신호를 7일 완료', xp: 300, test: (c) => Object.keys(c.p.daily).length >= 7 },
  ];

  // ---------- 오늘의 신호 ----------
  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  // 열린 곡 중에서 날짜로 정해져요 (하루 종일 같음)
  function daily(isLocked) {
    const key = today();
    const r = SP.util.rng('daily:' + key);
    const open = SP.SONGS.filter((s) => !isLocked || !isLocked(s));
    const song = open[Math.floor(r() * open.length)] || SP.SONGS[0];
    const diffIdx = Math.floor(r() * 3);
    return { key, song, diffIdx, done: !!P().daily[key] };
  }

  // ---------- 한 판 끝났을 때 ----------
  // res: play.js 의 결과. 돌려주는 값: 얻은 XP, 레벨 변화, 새 업적
  function record(res, isLocked) {
    const p = P();
    const st = p.stats;
    const before = levelOf(p.xp);
    const hit = res.total - res.counts.miss;
    st.plays++;
    if (res.failed) st.fails++; else st.clears++;
    st.notes += Math.max(0, hit);
    st.time += Math.max(0, res.playTime || 0);
    st.maxCombo = Math.max(st.maxCombo, res.maxCombo);
    if (!res.failed && res.lamp >= 4) st.fc++;
    for (const k of ['stellar', 'perfect', 'great', 'good', 'miss']) st[k] += res.counts[k] || 0;

    // XP: 친 노트 × 정확도 + 클리어 보너스, 난이도·세계선 배율
    let xp = Math.round(hit * 0.5 * (res.score / 1e6));
    if (!res.failed) xp += 40 + (res.lamp >= 4 ? 30 : 0);
    xp = Math.round(xp * [1, 1.3, 1.6][res.diffIdx] * (res.world === 2 ? 1.2 : 1));
    const parts = [{ name: '플레이', xp }];
    // 오늘의 신호 (클리어하면 XP 2배, 하루 한 번)
    const dl = daily(isLocked);
    let dailyNow = false;
    if (!dl.done && !res.failed && res.lamp >= 3 && dl.song.id === res.song.id && dl.diffIdx === res.diffIdx) {
      p.daily[dl.key] = true;
      dailyNow = true;
      parts.push({ name: '오늘의 신호 ×2', xp });
      xp *= 2;
    }
    p.xp += xp;
    // 업적
    const got = [];
    const ctx = { res, p, st };
    for (const a of ACH) {
      if (p.ach[a.id]) continue;
      let ok = false;
      try { ok = a.test(ctx); } catch (e) { ok = false; }
      if (ok) { p.ach[a.id] = Date.now(); p.xp += a.xp; got.push(a); }
    }
    const achXp = got.reduce((s, a) => s + a.xp, 0);
    if (got.length) parts.push({ name: '업적 ' + got.length + '개', xp: achXp });
    const after = levelOf(p.xp);
    SP.store.save();
    return { gained: xp + achXp, parts, before, after, got, dailyNow, xpTotal: p.xp };
  }
  // 플레이 밖에서 얻는 업적 (예: 마지막 이야기 보기)
  function check() {
    const p = P();
    const got = [];
    for (const a of ACH) {
      if (p.ach[a.id] || a.test.length !== 0) continue; // 플레이 결과가 필요 없는 업적만
      if (a.test({})) { p.ach[a.id] = Date.now(); p.xp += a.xp; got.push(a); }
    }
    if (got.length) { SP.store.save(); got.forEach((a) => toast(a)); }
    return got;
  }

  // ---------- 업적 알림 ----------
  function toast(a) {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<i>${a.icon}</i><div><small>${a.tag || 'ACHIEVEMENT UNLOCKED · +' + a.xp + ' XP'}</small><b>${a.name}</b><span>${a.desc}</span></div>`;
    box.appendChild(t);
    SP.audio.sfx('confirm');
    setTimeout(() => t.classList.add('out'), 3600);
    setTimeout(() => t.remove(), 4200);
  }

  return { P, levelOf, titleOf, TITLES, SKINS, skinOpen, skinLock, applySkin, setSkin, ACH, daily, record, check, toast, today };
})();
