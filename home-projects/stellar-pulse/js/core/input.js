// 키 입력. 누른 '정확한 시각'(performance.now 기준)을 함께 넘겨요.
SP.input = (() => {
  const handlers = [];
  const down = new Set();
  const on = (fn) => { handlers.push(fn); return () => handlers.splice(handlers.indexOf(fn), 1); };

  function emit(type, e) {
    for (let i = handlers.length - 1; i >= 0; i--) {
      if (handlers[i](type, e.code, e.timeStamp || performance.now(), e) === true) break;
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) { emit('repeat', e); return; }
    down.add(e.code);
    emit('down', e);
  });
  window.addEventListener('keyup', (e) => { down.delete(e.code); emit('up', e); });
  window.addEventListener('blur', () => {
    for (const c of Array.from(down)) emit('up', { code: c, timeStamp: performance.now() });
    down.clear();
  });
  const keyName = (code) => code.replace(/^Key/, '').replace(/^Digit/, '').replace('Semicolon', ';').replace('Comma', ',').replace('Period', '.').replace('Slash', '/');
  return { on, isDown: (c) => down.has(c), keyName };
})();
