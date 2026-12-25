// 프로필 화면: 러너 레벨·칭호, 업적, 스킨 고르기, 통계 (곡 선택에서 P)
SP.profile = (() => {
  const { $, el, fmtTime } = SP.util;
  const G = SP.progress;
  let tab = 'ach';

  function open() {
    SP.ui.show('profile', true);
    render();
  }
  function close() {
    SP.ui.hide('profile');
    SP.select.refresh();
  }
  const isOpen = () => SP.ui.isOpen('profile');

  // 레벨 막대 (결과 화면에서도 같이 써요)
  function levelHtml(xp) {
    const L = G.levelOf(xp);
    const pct = L.next ? (100 * L.cur) / L.next : 100;
    return `<div class="lv-box"><div class="lv-num"><small>LV</small>${L.lv}</div>
      <div class="lv-info"><b>${G.titleOf(L.lv)}</b><div class="lv-bar"><i style="width:${pct.toFixed(1)}%"></i></div>
      <span>${L.next ? `${L.cur} / ${L.next} XP` : 'MAX LEVEL'}</span></div></div>`;
  }

  function render() {
    const p = G.P();
    $('#pfHead').innerHTML = levelHtml(p.xp);
    document.querySelectorAll('#pfTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const body = $('#pfBody');
    body.innerHTML = '';
    if (tab === 'ach') {
      const n = G.ACH.filter((a) => p.ach[a.id]).length;
      body.appendChild(el('div', 'pf-sum', `업적 <b>${n}</b> / ${G.ACH.length}`));
      const grid = el('div', 'ach-grid');
      for (const a of G.ACH) {
        const got = !!p.ach[a.id];
        const hide = a.secret && !got;
        grid.appendChild(el('div', 'ach' + (got ? ' got' : ''), `<i>${hide ? '❔' : a.icon}</i><div><b>${hide ? '???' : a.name}</b><span>${hide ? '숨겨진 업적' : a.desc}</span></div><em>+${a.xp}</em>`));
      }
      body.appendChild(grid);
    } else if (tab === 'skin') {
      body.appendChild(el('div', 'pf-sum', '줄 색을 바꿔요. 판정이나 난이도는 그대로예요.'));
      const grid = el('div', 'skin-grid');
      for (const s of G.SKINS) {
        const open = G.skinOpen(s);
        const b = el('button', 'skin' + (p.skin === s.id ? ' on' : '') + (open ? '' : ' locked'),
          `<div class="sw">${s.colors.map((c) => `<i style="background:${c};box-shadow:0 0 10px ${c}"></i>`).join('')}</div><b>${s.name}</b><span>${open ? (p.skin === s.id ? '사용 중' : '고르기') : '🔒 ' + G.skinLock(s)}</span>`);
        b.onclick = () => { if (G.setSkin(s.id)) { SP.audio.sfx('confirm'); render(); } else SP.audio.sfx('blip'); };
        grid.appendChild(b);
      }
      body.appendChild(grid);
    } else {
      const st = p.stats;
      const tot = st.stellar + st.perfect + st.great + st.good + st.miss;
      const pct = (k) => (tot ? ((100 * st[k]) / tot).toFixed(1) + '%' : '-');
      const days = Object.keys(p.daily).length;
      const rows = [
        ['플레이', st.plays + '번'], ['클리어', st.clears + '번'], ['실패', st.fails + '번'],
        ['풀콤보', st.fc + '번'], ['친 노트', st.notes.toLocaleString() + '개'], ['플레이 시간', fmtTime(st.time)],
        ['최고 콤보', st.maxCombo], ['오늘의 신호', days + '일'], ['모은 XP', p.xp.toLocaleString()],
        ['STELLAR', pct('stellar')], ['PERFECT', pct('perfect')], ['GREAT', pct('great')], ['GOOD', pct('good')], ['MISS', pct('miss')],
      ];
      body.appendChild(el('div', 'stat-grid', rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')));
      body.appendChild(el('div', 'pf-sum', '칭호: ' + G.TITLES.map(([lv, t]) => `<span class="${G.levelOf(p.xp).lv >= lv ? 'on' : ''}">LV${lv} ${t}</span>`).join(' · ')));
    }
  }

  function onKey(type, code) {
    if (!isOpen() || type !== 'down') return false;
    if (code === 'Escape' || code === 'KeyP') close();
    else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      const tabs = ['ach', 'skin', 'stat'];
      tab = tabs[(tabs.indexOf(tab) + (code === 'ArrowRight' ? 1 : 2)) % 3];
      SP.audio.sfx('blip');
      render();
    }
    return true;
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#pfTabs button').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; render(); SP.audio.sfx('blip'); }; });
    $('#btnPfClose').onclick = close;
  });
  return { open, close, onKey, levelHtml, isOpen };
})();
