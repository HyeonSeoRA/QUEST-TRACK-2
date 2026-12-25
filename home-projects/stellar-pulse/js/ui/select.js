// 곡 선택 화면
SP.select = (() => {
  const { $, el, pad, fmtTime } = SP.util;
  const C = SP.config;
  let songIdx = 0, diffIdx = 1;
  let built = false;
  const thumbs = [];
  let renderQueue = Promise.resolve();
  const UNLOCK_ALL = /[?&]unlock/.test(location.search);

  function isLocked(song) {
    if (!song.unlock || UNLOCK_ALL) return false;
    const r = SP.store.data.records[song.unlock.song];
    return !(r && Object.values(r).some((x) => x.lamp >= 3));
  }

  function build() {
    if (built) return;
    built = true;
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    SP.SONGS.forEach((s) => { SP.drawJacket(c, s, isLocked(s)); thumbs.push(c.toDataURL()); });
    $('#btnStart').onclick = start;
    $('#btnSettings').onclick = () => SP.settings.open();
    $('#spdDown').onclick = () => speed(-0.25);
    $('#spdUp').onclick = () => speed(0.25);
  }

  function open() {
    build();
    const last = SP.store.data.last;
    songIdx = Math.min(last.song, SP.SONGS.length - 1);
    diffIdx = last.diff;
    SP.ui.show('select');
    renderList();
    choose(songIdx, true);
    prefetchAll();
  }

  function lampBadge(rec) {
    if (!rec || !rec.lamp) return '<i class="lamp l0"></i>';
    return `<i class="lamp l${rec.lamp}" title="${SP.LAMPS[rec.lamp]}"></i>`;
  }

  function renderList() {
    const list = $('#songList');
    list.innerHTML = '';
    SP.SONGS.forEach((s, i) => {
      const locked = isLocked(s);
      const card = el('div', 'song-card' + (i === songIdx ? ' on' : '') + (locked ? ' locked' : ''));
      const lamps = C.DIFFS.map((d) => lampBadge(SP.store.rec(s.id, d.id))).join('');
      card.innerHTML = `
        <img src="${thumbs[i]}" alt="">
        <div class="sc-txt">
          <div class="sc-title">${locked ? '??????' : s.title}</div>
          <div class="sc-sub">${locked ? 'LOCKED' : s.kr + ' · ' + s.artist}</div>
          <div class="sc-lv">${C.DIFFS.map((d) => `<span style="color:${d.color}">${s.levels[d.id]}</span>`).join('')}<em>${s.bpm} BPM</em></div>
        </div>
        <div class="sc-lamps">${lamps}</div>`;
      card.style.setProperty('--c', s.colors[0]);
      card.onclick = () => choose(i);
      list.appendChild(card);
    });
  }

  function choose(i, first) {
    const changed = i !== songIdx || first;
    songIdx = (i + SP.SONGS.length) % SP.SONGS.length;
    const s = SP.SONGS[songIdx];
    const locked = isLocked(s);
    document.querySelectorAll('.song-card').forEach((c, k) => c.classList.toggle('on', k === songIdx));
    const on = document.querySelector('.song-card.on');
    if (on) on.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    SP.drawJacket($('#jacket'), s, locked);
    $('#sdArtist').textContent = locked ? '???' : s.artist;
    $('#sdTitle').innerHTML = locked ? 'LOCKED' : `${s.title}<small>${s.kr}</small>`;
    const comp = SP.play.composed(s);
    $('#sdMeta').innerHTML = locked
      ? `<span class="lock-msg">🔒 ${s.unlock.text}</span>`
      : `<span>${s.bpm} BPM</span><span>${fmtTime(comp.duration - 2.5)}</span><span>${s.style === 'dnb' ? 'DRUM & BASS' : s.style === 'hard' ? 'HARDCORE' : 'TRANCE'}</span><p>${s.story}</p>`;
    SP.world.setPalette(s.colors);
    document.documentElement.style.setProperty('--accent', s.colors[0]);
    document.documentElement.style.setProperty('--accent2', s.colors[1]);
    renderDiff();
    if (changed) {
      SP.audio.stopPreview();
      if (!locked) queuePreview(songIdx);
    }
    SP.store.data.last.song = songIdx;
    SP.store.save();
  }

  function renderDiff() {
    const s = SP.SONGS[songIdx];
    const locked = isLocked(s);
    const tabs = $('#diffTabs');
    tabs.innerHTML = '';
    C.DIFFS.forEach((d, i) => {
      const b = el('button', 'diff-tab' + (i === diffIdx ? ' on' : ''), `<b>${d.name}</b><span>${s.levels[d.id]}</span>`);
      b.style.setProperty('--dc', d.color);
      b.onclick = () => { diffIdx = i; renderDiff(); SP.audio.sfx('blip'); };
      tabs.appendChild(b);
    });
    const d = C.DIFFS[diffIdx];
    if (locked) {
      $('#sdStats').innerHTML = ''; $('#sdBest').innerHTML = '';
    } else {
      const ch = SP.play.chartOf(s, diffIdx);
      $('#sdStats').innerHTML = `
        <div><b>${ch.count}</b><span>NOTES</span></div>
        <div><b>${ch.holds}</b><span>HOLDS</span></div>
        <div><b>${ch.mines}</b><span>MINES</span></div>
        <div><b>${ch.peak}</b><span>PEAK NPS</span></div>
        <div><b>${ch.timeline.flips.length + ch.timeline.warns.filter((w) => w.kind !== 'flip').length}</b><span>GIMMICKS</span></div>`;
      const rec = SP.store.rec(s.id, d.id);
      if (rec && rec.plays) {
        const rk = C.rankOf(rec.score);
        $('#sdBest').innerHTML = `<div class="best-rank" style="color:${rk.color}">${rec.score ? rk.r : '-'}</div>
          <div class="best-txt"><b>${pad(rec.score, 7)}</b><span>${rec.acc ? rec.acc.toFixed(2) + '%' : ''} · MAX ${rec.combo} · ${rec.plays} PLAYS</span><em class="lt l${rec.lamp}">${SP.LAMPS[rec.lamp] || ''}</em></div>`;
      } else $('#sdBest').innerHTML = '<div class="best-none">NO RECORD — 첫 도전!</div>';
    }
    $('#btnStart').disabled = locked;
    renderMods();
    $('#spdVal').textContent = SP.store.settings.speed.toFixed(2);
    SP.store.data.last.diff = diffIdx;
    SP.store.save();
  }

  function renderMods() {
    const box = $('#mods');
    box.innerHTML = '';
    const mods = SP.store.data.mods;
    C.MODS.forEach((m) => {
      const b = el('button', 'mod' + (mods[m.id] ? ' on' : ''), `<kbd>${m.key}</kbd>${m.name}`);
      b.title = m.desc;
      b.onclick = () => toggleMod(m.id);
      box.appendChild(b);
    });
  }
  function toggleMod(id) {
    const mods = SP.store.data.mods;
    mods[id] = !mods[id];
    if (id === 'nofail' && mods.nofail) { mods.death = false; mods.perfectOnly = false; }
    if ((id === 'death' || id === 'perfectOnly') && mods[id]) mods.nofail = false;
    SP.store.save();
    renderMods();
    SP.audio.sfx('blip', mods[id]);
  }
  function speed(dv) {
    const s = SP.store.settings;
    s.speed = Math.round(Math.min(10, Math.max(1, s.speed + dv)) * 100) / 100;
    SP.store.save();
    $('#spdVal').textContent = s.speed.toFixed(2);
  }

  function setStatus(t) { $('#sdStatus').textContent = t || ''; }
  function queuePreview(i) {
    const s = SP.SONGS[i];
    if (SP.audio.isCached(s.id)) { SP.audio.startPreview(SP.audio.cached(s.id), s.preview * SP.play.composed(s).spb); return; }
    setStatus('◌ 음악 합성 중…');
    renderQueue = renderQueue.then(() => SP.play.prepare(s)).then((buf) => {
      if (songIdx === i && SP.ui.current === 'select') {
        setStatus('');
        SP.audio.startPreview(buf, s.preview * SP.play.composed(s).spb);
      }
    });
  }

  // 나머지 곡도 미리 합성해 두기 (곡을 고를 때 기다리지 않게)
  let prefetched = false;
  function prefetchAll() {
    if (prefetched) return;
    prefetched = true;
    SP.SONGS.forEach((s) => { renderQueue = renderQueue.then(() => SP.play.prepare(s)); });
  }

  function start() {
    const s = SP.SONGS[songIdx];
    if (isLocked(s)) { SP.audio.sfx('blip'); return; }
    SP.audio.stopPreview();
    SP.audio.sfx('confirm');
    SP.play.start(songIdx, diffIdx);
  }

  function onKey(type, code) {
    if (type !== 'down' || SP.ui.current !== 'select' || SP.ui.isOpen('settings') || SP.ui.isOpen('calib')) return false;
    if (code === 'ArrowUp') { choose(songIdx - 1); SP.audio.sfx('blip'); }
    else if (code === 'ArrowDown') { choose(songIdx + 1); SP.audio.sfx('blip'); }
    else if (code === 'ArrowLeft') { diffIdx = (diffIdx + 2) % 3; renderDiff(); SP.audio.sfx('blip'); }
    else if (code === 'ArrowRight') { diffIdx = (diffIdx + 1) % 3; renderDiff(); SP.audio.sfx('blip'); }
    else if (code === 'Enter') start();
    else if (code === 'BracketLeft') speed(-0.25);
    else if (code === 'BracketRight') speed(0.25);
    else if (code === 'KeyS') SP.settings.open();
    else if (code === 'Escape') { SP.audio.stopPreview(); SP.ui.show('title'); }
    else {
      const m = C.MODS.find((x) => 'Digit' + x.key === code);
      if (m) toggleMod(m.id);
      else return false;
    }
    return true;
  }
  return { open, onKey, refresh: () => { if (built) { renderList(); renderDiff(); } } };
})();
