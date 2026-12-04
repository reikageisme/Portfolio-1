/* Anti-inspect layer (deterrent only — real security lives on the server).
   Disabled on localhost so development and testing are not blocked. */
(function () {
  const host = location.hostname;
  const isDev = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');
  if (isDev) return;

  const notify = (message) => {
    if (typeof Notify !== 'function') return;
    new Notify({
      status: 'error',
      title: 'Blocked',
      text: message,
      effect: 'slide',
      speed: 300,
      showIcon: true,
      showCloseButton: true,
      autoclose: true,
      autotimeout: 2500,
      gap: 10,
      position: 'right top'
    });
  };

  // Third-party detector, pinned to a fixed version (was "@latest")
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/disable-devtool@0.3.9/disable-devtool.min.js';
  s.setAttribute('disable-devtool-auto', '');
  s.setAttribute('disable-devtool-config', JSON.stringify({
    md5: '08a67a6123900e64856933e625bbaa4c',
    checkInterval: 500,
    clearIntervalWhenDevOpen: false,
    disableSelect: false,
    disableCopy: false,
    disableMenu: true,
    disableShortcuts: true,
    disableDevtools: true
  }));
  document.head.appendChild(s);

  const combos = [
    { key: 'F12', msg: 'F12 is disabled!' },
    { ctrl: true, shift: true, key: 'I', msg: 'Ctrl + Shift + I is disabled!' },
    { ctrl: true, shift: true, key: 'J', msg: 'Ctrl + Shift + J is disabled!' },
    { ctrl: true, shift: true, key: 'C', msg: 'Ctrl + Shift + C is disabled!' },
    { ctrl: true, key: 'U', msg: 'Ctrl + U is disabled!' },
    { ctrl: true, key: 'S', msg: 'Ctrl + S is disabled!' }
  ];

  document.addEventListener('keydown', (e) => {
    const key = (e.key || '').toUpperCase();
    const ctrl = e.ctrlKey || e.metaKey;
    for (const c of combos) {
      if (key === c.key && !!c.ctrl === ctrl && !!c.shift === e.shiftKey) {
        e.preventDefault();
        notify(c.msg);
        return;
      }
    }
  });

  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    notify('Right-click is disabled!');
  });

  console.log('%cReiKage', 'font: 800 42px sans-serif; color: #3b82f6; text-shadow: 0 0 12px #22d3ee;');
  console.log('%cNice try 👀  — muốn xem source thì ghé github.com/reikageisme nhé.', 'font: 14px monospace; color: #94a3b8;');
})();
