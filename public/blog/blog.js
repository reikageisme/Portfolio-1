/* Blog pages: same theme, language and background behaviour as the main page, without the music */
(function () {
  'use strict';
  const root = document.documentElement;
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const theme = () => (root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

  const video = document.getElementById('bgVideo');
  const still = navigator.connection && navigator.connection.saveData; // poster only, as on the main page
  const btn = document.getElementById('themeToggle');
  const play = () => { const p = video.play(); if (p) p.catch(() => {}); };
  function sync() {
    const src = video.dataset[theme()];
    video.poster = src.replace('.mp4', '.jpg');
    if (!still) { video.src = src; play(); }
    btn.innerHTML = `<i class="fa-solid fa-${theme() === 'dark' ? 'sun' : 'moon'}"></i>`;
    document.querySelector('meta[name="theme-color"]').content = theme() === 'dark' ? '#070b14' : '#eef2f8';
  }
  btn.addEventListener('click', () => {
    const next = theme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    save('theme', next);
    sync();
  });
  document.addEventListener('visibilitychange', () => {
    if (still) return;
    if (document.hidden) video.pause(); else play();
  });
  sync();

  const langNext = document.getElementById('langNext');
  langNext.addEventListener('click', () => save('lang', langNext.dataset.lang));

  document.querySelectorAll('[data-copy-code]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.parentElement.querySelector('code').textContent); } catch (e) { return; }
    const old = b.innerHTML;
    b.innerHTML = '<i class="fa-solid fa-check"></i>';
    b.title = b.dataset.done;
    setTimeout(() => { b.innerHTML = old; b.title = b.getAttribute('aria-label'); }, 1400);
  }));
})();
