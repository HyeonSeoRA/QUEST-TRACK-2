// 설정 화면
SP.settings = (() => {
  const { $, el } = SP.util;
  let waitKey = -1;
  const ROWS = [
    { id: 'speed', name: '노트 속도', type: 'range', min: 1, max: 10, step: 0.25, fmt: (v) => v.toFixed(2) },
    { id: 'offset', name: '싱크 오프셋', type: 'range', min: -250, max: 250, step: 1, fmt: (v) => (v > 0 ? '+' : '') + v + ' ms', hint: '노트가 소리보다 빨리 오면 + 쪽으로' },
    { id: 'musicVol', name: '음악 소리', type: 'range', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { id: 'sfxVol', name: '효과음 소리', type: 'range', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { id: 'hitsound', name: '타격음', type: 'bool' },
    { id: 'laneCover', name: '레인 커버', type: 'range', min: 0, max: 60, step: 5, fmt: (v) => v + '%', hint: '먼 쪽을 가려요 (빠른 곡이 잘 보일 때도 있어요)' },
    { id: 'showMs', name: 'FAST/SLOW ms 표시', type: 'bool' },
    { id: 'bloom', name: '빛 번짐', type: 'bool' },
    { id: 'shake', name: '화면 흔들림', type: 'bool' },
    { id: 'quality', name: '화질', type: 'choice', options: [['high', '높음'], ['mid', '보통'], ['low', '낮음']] },
    { id: 'keys', name: '키 설정', type: 'keys' },
  ];

  function render() {
    const s = SP.store.settings;
    const grid = $('#setGrid');
    grid.innerHTML = '';
    for (const r of ROWS) {
      const row = el('div', 'set-row');
      row.appendChild(el('label', '', r.name + (r.hint ? `<small>${r.hint}</small>` : '')));
      const ctl = el('div', 'set-ctl');
      if (r.type === 'range') {
        const inp = el('input'); inp.type = 'range'; inp.min = r.min; inp.max = r.max; inp.step = r.step; inp.value = s[r.id];
        const val = el('b', '', r.fmt(s[r.id]));
        inp.oninput = () => { s[r.id] = parseFloat(inp.value); val.textContent = r.fmt(s[r.id]); apply(); };
        if (r.id === 'offset') {
          const m = el('button', 'mini', '−'), p = el('button', 'mini', '+');
          m.onclick = () => { s.offset--; inp.value = s.offset; val.textContent = r.fmt(s.offset); apply(); };
          p.onclick = () => { s.offset++; inp.value = s.offset; val.textContent = r.fmt(s.offset); apply(); };
          ctl.append(m, inp, p, val);
        } else ctl.append(inp, val);
      } else if (r.type === 'bool') {
        const b = el('button', 'toggle' + (s[r.id] ? ' on' : ''), s[r.id] ? 'ON' : 'OFF');
        b.onclick = () => { s[r.id] = !s[r.id]; b.className = 'toggle' + (s[r.id] ? ' on' : ''); b.textContent = s[r.id] ? 'ON' : 'OFF'; apply(); };
        ctl.append(b);
      } else if (r.type === 'choice') {
        for (const [v, label] of r.options) {
          const b = el('button', 'toggle' + (s[r.id] === v ? ' on' : ''), label);
          b.onclick = () => { s[r.id] = v; apply(); render(); SP.world.resize(); };
          ctl.append(b);
        }
      } else if (r.type === 'keys') {
        s.keys.forEach((k, i) => {
          const b = el('button', 'keybtn' + (waitKey === i ? ' wait' : ''), waitKey === i ? '?' : SP.input.keyName(k));
          b.onclick = () => { waitKey = i; render(); };
          ctl.append(b);
        });
        const rs = el('button', 'mini wide', '기본값');
        rs.onclick = () => { s.keys = SP.config.DEFAULT_KEYS.slice(); waitKey = -1; apply(); render(); };
        ctl.append(rs);
      }
      row.appendChild(ctl);
      grid.appendChild(row);
    }
  }
  function apply() { SP.store.save(); SP.audio.applyVolumes(); }
  function open() { waitKey = -1; render(); SP.ui.show('settings', true); }
  function close() { SP.ui.hide('settings'); SP.store.save(); SP.select.refresh(); }
  function onKey(type, code) {
    if (!SP.ui.isOpen('settings') || SP.ui.isOpen('calib') || type !== 'down') return false;
    if (waitKey >= 0) {
      if (code !== 'Escape' && code !== 'Space' && code !== 'Enter') {
        const keys = SP.store.settings.keys;
        const dup = keys.indexOf(code);
        if (dup >= 0) keys[dup] = keys[waitKey];
        keys[waitKey] = code;
        apply();
      }
      waitKey = -1; render();
      return true;
    }
    if (code === 'Escape' || code === 'KeyS') close();
    return true;
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('#btnSetClose').onclick = close;
    $('#btnCalib').onclick = () => SP.calibrate.open();
  });
  return { open, close, onKey, render };
})();
