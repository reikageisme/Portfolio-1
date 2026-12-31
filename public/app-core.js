/* =========================================================
   ReiKage portfolio — app core
   ========================================================= */
(function () {
  'use strict';

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let lang = store.get('lang') || 'vi';
  let data = null;
  const L = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? (v[lang] ?? v.en ?? v.vi ?? '') : v);

  const UI = {
    vi: {
      about: 'Về tôi', socials: 'Kết nối', contact: 'Liên hệ', skills: 'Kỹ năng', journey: 'Hành trình',
      research: 'Nghiên cứu', researchLead: 'Trọng tâm: bảo mật AI — mô hình thị giác và mô hình ngôn ngữ bị tấn công như thế nào, và phòng thủ ra sao. Bên cạnh đó là tìm và báo lỗ hổng trong phần mềm mã nguồn mở.',
      projects: 'Dự án', ctf: 'CTF (cùng team 6h4T 9pT pR0)', certs: 'Chứng chỉ & thành tích', donate: 'Mời mình ly cà phê',
      navAbout: 'Giới thiệu', navResearch: 'Nghiên cứu', navProjects: 'Dự án', navContact: 'Liên hệ',
      ctaContact: 'Liên hệ hợp tác', ctaResearch: 'Xem nghiên cứu',
      enter: 'Nhấn để vào', introHint: 'có nhạc nền · bật loa lên nhé', introTag: 'Security Researcher · Founder @ ACE Cyber Security',
      footer: 'tự host trên homelab Proxmox', email: 'Email', phone: 'Điện thoại', location: 'Vị trí', school: 'Trường',
      copied: 'Đã copy', copy: 'Copy', readPaper: 'Mã nguồn & dữ liệu →', visit: 'Truy cập',
      readSummary: 'Đọc tóm tắt paper', readPost: 'Đọc bài phân tích', readAdvisory: 'Thông báo gốc →', viewPdf: 'Xem bản scan PDF', submittedOn: 'Nộp ngày', cite: 'Trích dẫn',
      keyFindings: 'Kết quả chính', figures: 'Hình & dữ liệu', questions: 'Câu hỏi nghiên cứu', setup: 'Thiết lập đo',
      abstractNote: '(bản gốc tiếng Anh)', awards: 'Diễn tập an ninh mạng', close: 'Đóng',
      verify: 'Xem chứng chỉ', holder: 'Chủ tài khoản', loadErr: 'Không tải được dữ liệu hồ sơ.'
    },
    en: {
      about: 'About me', socials: 'Connect', contact: 'Contact', skills: 'Skills', journey: 'Journey',
      research: 'Research', researchLead: 'Focus: AI security — how vision and language models get attacked, and how to defend them. I also find and report vulnerabilities in open-source software.',
      projects: 'Projects', ctf: 'CTF (with team 6h4T 9pT pR0)', certs: 'Certifications & awards', donate: 'Buy me a coffee',
      navAbout: 'About', navResearch: 'Research', navProjects: 'Projects', navContact: 'Contact',
      ctaContact: 'Work with me', ctaResearch: 'See research',
      enter: 'Click to enter', introHint: 'background music · turn your sound on', introTag: 'Security Researcher · Founder @ ACE Cyber Security',
      footer: 'self-hosted on a Proxmox homelab', email: 'Email', phone: 'Phone', location: 'Location', school: 'School',
      copied: 'Copied', copy: 'Copy', readPaper: 'Code & data →', visit: 'Visit',
      readSummary: 'Read the paper summary', readPost: 'Read the write-up', readAdvisory: 'Advisory →', viewPdf: 'View scanned PDF', submittedOn: 'Submitted', cite: 'Cite',
      keyFindings: 'Key findings', figures: 'Figures & data', questions: 'Research questions', setup: 'Measurement setup',
      abstractNote: '(original)', awards: 'Cybersecurity drills', close: 'Close',
      verify: 'View certificate', holder: 'Account holder', loadErr: 'Could not load profile data.'
    },
    ru: {
      about: 'Обо мне', socials: 'Связь', contact: 'Контакты', skills: 'Навыки', journey: 'Путь',
      research: 'Исследования', researchLead: 'Фокус: безопасность ИИ — как атакуют модели компьютерного зрения и языковые модели и как их защищать. Также ищу уязвимости в открытом ПО и сообщаю о них.',
      projects: 'Проекты', ctf: 'CTF (с командой 6h4T 9pT pR0)', certs: 'Сертификаты и достижения', donate: 'Угостить кофе',
      navAbout: 'Обо мне', navResearch: 'Исследования', navProjects: 'Проекты', navContact: 'Контакты',
      ctaContact: 'Связаться', ctaResearch: 'Исследования',
      enter: 'Нажмите, чтобы войти', introHint: 'фоновая музыка · включите звук', introTag: 'Исследователь безопасности · основатель ACE Cyber Security',
      footer: 'на собственном Proxmox-хоумлабе', email: 'Email', phone: 'Телефон', location: 'Город', school: 'Университет',
      copied: 'Скопировано', copy: 'Копировать', readPaper: 'Код и данные →', visit: 'Открыть',
      readSummary: 'Краткое изложение статьи', readPost: 'Читать разбор', readAdvisory: 'Уведомление →', viewPdf: 'Открыть скан PDF', submittedOn: 'Подана', cite: 'Цитировать',
      keyFindings: 'Главные результаты', figures: 'Рисунки и данные', questions: 'Исследовательские вопросы', setup: 'Условия измерений',
      abstractNote: '(оригинал на английском)', awards: 'Киберучения', close: 'Закрыть',
      verify: 'Открыть сертификат', holder: 'Получатель', loadErr: 'Не удалось загрузить данные профиля.'
    }
  };
  const LANGS = ['vi', 'en', 'ru'];
  const FLAGS = { vi: 'vn', en: 'gb', ru: 'ru' };
  const LOCALES = { vi: 'vi-VN', en: 'en-GB', ru: 'ru-RU' };
  if (!LANGS.includes(lang)) lang = 'vi';
  const t = (k) => UI[lang][k] || UI.en[k] || k;

  // ================================================================ boot
  document.addEventListener('DOMContentLoaded', async () => {
    applyStaticText();
    initBackground();
    initIntro();
    initThemeToggle();
    initLangToggle();
    initClock();
    initCursor();
    initSpotlight();
    initBackToTop();
    initCopy();

    try {
      const r = await fetch('/api/profile', { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      data = await r.json();
    } catch (err) {
      console.error('Profile load failed:', err);
      toast(t('loadErr'), 'error');
      data = null;
    }
    renderAll();
    initPaperModal();
    initDock();
    initReveal();
    initTyped();
    initTerminal();
  });

  // ============================================================ rendering
  function applyStaticText() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    const flag = $('#langToggle img');
    if (flag) {
      flag.src = `https://flagcdn.com/w40/${FLAGS[lang]}.png`;
      flag.alt = lang.toUpperCase();
    }
  }

  function renderAll() {
    if (!data) return;
    $('#statusText').textContent = L(data.status);
    $('#heroLocation').textContent = L(data.contact.location);
    $('#aboutContent').textContent = L(data.about);

    $('#aboutStats').innerHTML = (data.stats || [])
      .map((s) => `<div class="stat"><b>${esc(s.value)}</b><span>${esc(L(s.label))}</span></div>`).join('');

    $('#heroBadges').innerHTML = (data.badges || []).map((b, i) => {
      const inner = `<i class="${esc(b.icon)}"></i>${esc(L(b.label))}`;
      const cls = 'badge' + (i === 0 ? ' founder' : '');
      return b.url ? `<a class="${cls}" href="${esc(b.url)}" target="_blank" rel="noopener">${inner}</a>` : `<span class="${cls}">${inner}</span>`;
    }).join('');
    $('#ctaMail').href = 'mailto:' + data.contact.email;

    const stack = (data.stack || []).map((s) => `<span>${esc(s)}</span>`).join('');
    $('#marqueeTrack').innerHTML = stack + stack; // doubled for a seamless loop

    const STATE_ICON = { wip: '● ', review: '⏳ ', done: '✓ ', advisory: '🛡 ' };
    const langFile = lang === 'vi' ? '' : lang + '.html'; // blog pages: index.html (vi), en.html, ru.html
    $('#navBlog').href = '/blog/' + langFile;
    $('#researchContent').innerHTML = (data.research || []).map((r, i) => `
      <article class="paper${r.paper ? ' has-paper' : ''}">
        <span class="paper-state ${esc(r.state || 'done')}">${STATE_ICON[r.state] || '✓ '}${esc(L(r.status))}</span>
        <h3>${esc(L(r.title))}</h3>
        <p class="paper-sub">${esc(L(r.subtitle))}</p>
        <div class="metrics">${r.metrics.map((m) => `<div class="metric"><b>${esc(m.value)}</b><span>${esc(L(m.label))}</span></div>`).join('')}</div>
        <p>${esc(L(r.desc))}</p>
        ${r.paper ? `<button class="paper-teaser" type="button" data-open-paper="${i}" aria-label="${t('readSummary')}"><img src="${esc(r.paper.figures[0].src)}" alt="Fig. 1" loading="lazy"></button>` : ''}
        ${r.paper ? `<div class="paper-actions">
          <button class="btn btn-primary btn-sm" type="button" data-open-paper="${i}"><i class="fa-solid fa-book-open"></i> ${t('readSummary')}</button>
          ${r.doi ? `<a class="btn btn-sm" href="https://doi.org/${esc(r.doi)}" target="_blank" rel="noopener"><i class="fa-solid fa-database"></i> DOI</a>` : ''}
        </div>` : ''}
        ${r.post ? `<div class="paper-actions"><a class="btn btn-primary btn-sm" href="${esc(r.post + langFile)}"><i class="fa-solid fa-book-open"></i> ${t('readPost')}</a></div>` : ''}
        <div class="paper-foot">
          <div class="chips">${r.tags.map((tg) => `<span class="chip">${esc(tg)}</span>`).join('')}</div>
          ${r.url ? `<a class="paper-link" href="${esc(r.url)}" target="_blank" rel="noopener">${t(r.state === 'advisory' ? 'readAdvisory' : 'readPaper')}</a>` : ''}
        </div>
      </article>`).join('');

    $('#awardsContent').innerHTML = (data.awards || []).map((a) => `
      <a class="award${a.highlight ? ' highlight' : ''}" href="${esc(a.pdf)}" target="_blank" rel="noopener" title="${t('viewPdf')}">
        <img class="award-thumb" src="${esc(a.thumb)}" alt="" loading="lazy">
        <div class="award-body">
          <b>${a.highlight ? '<i class="fa-solid fa-medal"></i> ' : ''}${esc(L(a.title))}</b>
          <small>${esc(L(a.detail))}</small>
          <span class="issuer"><i class="fa-solid fa-building-shield"></i> ${esc(L(a.issuer))}</span>
        </div>
        <span class="award-pdf mono"><i class="fa-regular fa-file-pdf"></i> PDF</span>
      </a>`).join('');
    renderPaperModal();

    $('#socialsContent').innerHTML = data.socials.map((s) => `
      <a class="social" href="${esc(s.url)}" target="_blank" rel="noopener">
        <i class="${esc(s.icon)}"></i>
        <span><b>${esc(s.name)}</b><small>${esc(s.sub || '')}</small></span>
      </a>`).join('');

    const c = data.contact;
    $('#contactContent').innerHTML = `
      <li><i class="fa-solid fa-at"></i><div class="kv-body"><small>${t('email')}</small><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>
          <button class="copy-btn" type="button" data-copy="${esc(c.email)}" title="${t('copy')}"><i class="fa-regular fa-copy"></i></button></li>
      <li><i class="fa-solid fa-phone"></i><div class="kv-body"><small>${t('phone')}</small><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></div>
          <button class="copy-btn" type="button" data-copy="${esc(c.phone)}" title="${t('copy')}"><i class="fa-regular fa-copy"></i></button></li>
      <li><i class="fa-solid fa-location-dot"></i><div class="kv-body"><small>${t('location')}</small><span class="val">${esc(L(c.location))}</span></div></li>
      <li><i class="fa-solid fa-building-columns"></i><div class="kv-body"><small>${t('school')}</small><span class="val">${esc(L(c.school))}</span></div></li>`;

    $('#skillsContent').innerHTML = data.skills.map((g) => `
      <div class="skill-group">
        <h3><i class="${esc(g.icon)}"></i>${esc(L(g.group))}</h3>
        <div class="chips">${g.items.map((i) => `<span class="chip">${esc(i)}</span>`).join('')}</div>
      </div>`).join('');

    $('#journeyContent').innerHTML = data.journey.map((j) => `
      <li>
        <div class="t-head"><b>${esc(L(j.title))} <span class="t-org">@ ${esc(j.org)}</span></b><span class="t-period">${esc(L(j.period))}</span></div>
        <p>${esc(L(j.desc))}</p>
      </li>`).join('');

    $('#projectsContent').innerHTML = data.projects.map((p) => {
      const links = [];
      if (p.url) {
        const isGit = /github\.com/.test(p.url);
        links.push(`<a href="${esc(p.url)}" target="_blank" rel="noopener"><i class="${isGit ? 'fa-brands fa-github' : 'fa-solid fa-arrow-up-right-from-square'}"></i>${isGit ? 'Code' : esc(p.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>`);
      }
      if (p.extra) links.push(`<a href="${esc(p.extra.url)}" target="_blank" rel="noopener">${esc(p.extra.label)}</a>`);
      const points = p.points ? `<ul class="points">${L(p.points).map((x) => `<li><i class="fa-solid fa-check"></i>${esc(x)}</li>`).join('')}</ul>` : '';
      return `
      <article class="project${p.featured ? ' featured' : ''}">
        <div class="project-head">
          <div><span class="project-role">${esc(L(p.role) || '')}</span><h3><i class="fa-solid ${p.featured ? 'fa-rocket' : 'fa-terminal'}"></i>${esc(p.name)}</h3></div>
          <div class="project-links">${links.join('')}</div>
        </div>
        <p>${esc(L(p.desc))}</p>
        ${points}
        ${p.modules ? `<div class="modules"><span class="modules-label mono">Aegis SOC · modules</span><div class="module-grid">${p.modules.map((m) => `<span class="mono">${esc(m)}</span>`).join('')}</div></div>` : ''}
        <div class="chips">${p.tags.map((tg) => `<span class="chip">${esc(tg)}</span>`).join('')}</div>
      </article>`;
    }).join('');

    $('#ctfContent').innerHTML = data.ctf.map((e) => `
      <li class="${e.podium ? 'podium' : ''}">
        <span class="rank">${e.podium ? '<i class="fa-solid fa-trophy"></i> ' : ''}${esc(e.rank)}</span>
        <span class="ev">${esc(e.event)}</span>
        <span class="pts">${esc(e.score)}</span>
      </li>`).join('');

    $('#certsContent').innerHTML = data.certs.map((c2) => `
      <a class="cert" href="${esc(c2.url)}" target="_blank" rel="noopener" title="${t('verify')}">
        <div class="cert-badge">${c2.badge ? `<img src="${esc(c2.badge)}" alt="${esc(c2.short)} badge" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'fa-solid fa-shield-halved'}))">` : '<i class="fa-solid fa-shield-halved"></i>'}</div>
        <div>
          <span class="cert-short">${esc(c2.short)}</span>
          <b>${esc(c2.name)}</b>
          <span class="issuer"><i class="fa-solid fa-building-shield"></i> ${esc(c2.issuer)}</span>
          <small>${esc(L(c2.desc))}</small>
        </div>
      </a>`).join('');

    $('#paymentContent').innerHTML = data.payment.map((p) => `
      <div class="pay">
        <i class="${esc(p.icon)}"></i>
        <div class="pay-body"><b>${esc(p.name)}</b><small>${t('holder')}: ${esc(p.holder)}</small><code>${esc(p.account)}</code></div>
        <button class="copy-btn" type="button" data-copy="${esc(p.account)}" title="${t('copy')}"><i class="fa-regular fa-copy"></i></button>
      </div>`).join('');
  }

  // =========================================================== background
  function initBackground() {
    const video = $('#bgVideo');
    if (!video) return;
    const saveData = navigator.connection && navigator.connection.saveData;
    const setSrc = (theme) => {
      const src = video.dataset[theme];
      video.poster = src.replace('.mp4', '.jpg');
      if (saveData) return; // poster only on data-saver connections
      video.src = src;
      const p = video.play();
      if (p) p.catch(() => {});
    };
    setSrc(currentTheme());
    video.addEventListener('playing', () => video.classList.remove('is-swapping'));
    window.__swapBackground = (theme) => {
      video.classList.add('is-swapping');
      setTimeout(() => { setSrc(theme); if (saveData) video.classList.remove('is-swapping'); }, 350);
    };
    // Pause decoding when the tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (!video.src) return;
      if (document.hidden) video.pause(); else video.play().catch(() => {});
    });
  }

  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }

  function initThemeToggle() {
    const btn = $('#themeToggle');
    const sync = () => { btn.innerHTML = currentTheme() === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>'; };
    sync();
    btn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      $('meta[name="theme-color"]').setAttribute('content', next === 'dark' ? '#070b14' : '#eef2f8');
      store.set('theme', next);
      sync();
      if (window.__swapBackground) window.__swapBackground(next);
      if (window.Music) window.Music.setTheme(next);
    });
  }

  function initLangToggle() {
    $('#langToggle').addEventListener('click', () => {
      lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
      store.set('lang', lang);
      applyStaticText();
      renderAll();
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
      restartTyped();
    });
  }

  // ================================================================ intro
  function initIntro() {
    const intro = $('#intro');
    const btn = $('#enterBtn');
    let done = false;
    const enter = () => {
      if (done) return;
      done = true;
      intro.classList.add('is-leaving');
      document.body.classList.remove('is-intro');
      if (window.Music) window.Music.start(currentTheme());
      if (window.__openPaperAfterIntro && window.__openPaper) { window.__openPaperAfterIntro = false; setTimeout(() => window.__openPaper(), 700); }
      setTimeout(() => {
        const v = intro.querySelector('video');
        if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
        intro.remove();
      }, 900);
    };
    btn.addEventListener('click', enter);
    intro.addEventListener('click', (e) => { if (e.target !== btn) enter(); });
    document.addEventListener('keydown', (e) => { if (!done && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); enter(); } });
    btn.focus({ preventScroll: true });
  }

  // =============================================================== typed
  let typedTimer = 0;
  function initTyped() { restartTyped(); }
  function restartTyped() {
    clearTimeout(typedTimer);
    const el = $('#typedRole');
    if (!el || !data) return;
    const roles = L(data.roles) || [];
    if (reduceMotion) { el.textContent = roles[0] || ''; return; }
    let r = 0, i = 0, deleting = false;
    const tick = () => {
      const word = roles[r] || '';
      i += deleting ? -1 : 1;
      el.textContent = word.slice(0, i);
      let delay = deleting ? 28 : 55 + Math.random() * 40;
      if (!deleting && i >= word.length) { deleting = true; delay = 1800; }
      else if (deleting && i <= 0) { deleting = false; r = (r + 1) % roles.length; delay = 350; }
      typedTimer = setTimeout(tick, delay);
    };
    el.textContent = '';
    tick();
  }

  // =============================================================== clock
  function initClock() {
    const el = $('#currentTime');
    const fmt = () => {
      const now = new Date();
      const loc = LOCALES[lang];
      const time = now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
      const date = now.toLocaleDateString(loc, { timeZone: 'Asia/Ho_Chi_Minh' });
      el.textContent = `${time} · ${date} (GMT+7)`;
    };
    fmt();
    setInterval(fmt, 1000);
  }

  // ========================================================= paper modal
  let paperIdx = -1;
  function renderPaperModal() {
    const dlg = $('#paperModal');
    if (!dlg || !data) return;
    if (paperIdx < 0) paperIdx = (data.research || []).findIndex((r) => r.paper);
    const r = data.research[paperIdx];
    if (!r || !r.paper) return;
    const p = r.paper;
    const date = new Date(p.submitted + 'T00:00:00').toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric' });
    $('#paperBody').innerHTML = `
      <header class="pm-head">
        <div class="pm-badges">
          <span class="paper-state review">⏳ ${esc(L(r.status))}</span>
          <span class="pm-venue mono"><i class="fa-solid fa-book"></i> ${esc(p.venue)} · ${esc(p.type)}</span>
        </div>
        <h2 id="paperTitle">${esc(r.title)}</h2>
        <p class="pm-sub">${esc(L(r.subtitle).split(' — ')[0])}</p>
        <p class="pm-authors">${p.authors.map((a) => `<span class="${a.me ? 'me' : ''}">${esc(a.name)}${a.corresponding ? ' <i class="fa-regular fa-envelope" title="Corresponding author"></i>' : ''}</span>`).join(', ')} <span class="pm-aff">· ${esc(p.authors[0].aff)}</span></p>
        <p class="pm-date mono"><i class="fa-regular fa-calendar"></i> ${t('submittedOn')} ${esc(date)}</p>
        <div class="pm-links">${p.links.map((l) => `<a class="btn btn-sm" href="${esc(l.url)}" target="_blank" rel="noopener"><i class="${esc(l.icon)}"></i> ${esc(l.label)}</a>`).join('')}
          <button class="btn btn-sm" type="button" data-copy="${esc(p.bibtex)}"><i class="fa-solid fa-quote-right"></i> ${t('cite')}</button></div>
      </header>

      <section class="pm-sec">
        <h3 class="mono">TL;DR</h3>
        <p class="pm-tldr">${esc(L(p.tldr))}</p>
      </section>

      <section class="pm-sec">
        <h3 class="mono">${t('keyFindings')}</h3>
        <div class="pm-findings">${p.findings.map((f) => `
          <div class="pm-finding"><b class="mono">${esc(f.value)}</b><h4>${esc(L(f.title))}</h4><p>${esc(L(f.text))}</p></div>`).join('')}</div>
      </section>

      <section class="pm-sec">
        <h3 class="mono">${t('figures')}</h3>
        <div class="pm-figs">${p.figures.map((f, i) => `
          <figure class="pm-fig"><a href="${esc(f.src)}" target="_blank" rel="noopener"><img src="${esc(f.src)}" alt="Figure ${i + 1}" loading="lazy"></a>
          <figcaption><b>Fig. ${i + 1}.</b> ${esc(L(f.cap))}</figcaption></figure>`).join('')}</div>
      </section>

      <div class="pm-two">
        <section class="pm-sec">
          <h3 class="mono">${t('questions')}</h3>
          <ul class="pm-list">${p.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>
        </section>
        <section class="pm-sec">
          <h3 class="mono">${t('setup')}</h3>
          <ul class="pm-list mono">${p.setup.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>
        </section>
      </div>

      <section class="pm-sec">
        <h3 class="mono">Abstract <span class="pm-note">${t('abstractNote')}</span></h3>
        <p class="pm-abstract">${esc(p.abstract)}</p>
        <p class="pm-kw">${p.keywords.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</p>
      </section>

      <section class="pm-sec">
        <h3 class="mono">${t('cite')} <span class="pm-note">BibTeX · Zenodo</span></h3>
        <pre class="pm-bib mono">${esc(p.bibtex)}</pre>
      </section>`;
  }

  function initPaperModal() {
    const dlg = $('#paperModal');
    if (!dlg) return;
    const open = (i) => {
      if (i != null) { paperIdx = i; renderPaperModal(); }
      if (!dlg.open) dlg.showModal();
      dlg.querySelector('.pm-scroll').scrollTop = 0;
      document.body.classList.add('modal-open');
      if (location.hash !== '#paper') history.replaceState(null, '', '#paper');
    };
    const close = () => { if (dlg.open) dlg.close(); };
    dlg.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      if (location.hash === '#paper') history.replaceState(null, '', location.pathname + location.search);
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-open-paper]');
      if (b) open(parseInt(b.dataset.openPaper, 10));
    });
    $('#paperClose').addEventListener('click', close);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // click on the backdrop
    window.__openPaper = open;
    // shareable link: taunahn.id.vn/#paper opens the summary once the visitor is past the intro
    if (location.hash === '#paper') window.__openPaperAfterIntro = true;
  }

  // ================================================================ dock
  function initDock() {
    const links = Array.from(document.querySelectorAll('.dock [data-nav]'));
    const map = new Map(links.map((a) => [a.dataset.nav, a]));
    // sections that light up each dock item
    const owner = { about: 'about', socials: 'about', journey: 'about', research: 'research', projects: 'projects', skills: 'projects', certs: 'projects', contact: 'contact', donate: 'contact', terminal: 'contact' };
    if (!('IntersectionObserver' in window)) return;
    const visible = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => visible.set(en.target.id, en.intersectionRatio));
      let best = null, bestR = 0;
      visible.forEach((r, id) => { if (r > bestR) { bestR = r; best = id; } });
      links.forEach((a) => a.classList.remove('active'));
      if (best && window.scrollY > 120 && map.get(owner[best])) map.get(owner[best]).classList.add('active');
    }, { threshold: [0, 0.25, 0.5, 0.75, 1], rootMargin: '-80px 0px -35% 0px' });
    Object.keys(owner).forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  // ============================================================== reveal
  function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) { items.forEach((el) => el.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach((el, i) => { el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
  }

  // ===================================================== card spotlight
  function initSpotlight() {
    if (window.matchMedia('(hover: none)').matches) return;
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest && e.target.closest('.card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  // ======================================================== spider cursor
  function initCursor() {
    const canvas = $('#spider-canvas');
    if (!canvas) return;
    if (window.matchMedia('(max-width: 768px)').matches || window.matchMedia('(hover: none)').matches) {
      canvas.remove();
      return;
    }
    document.body.classList.add('custom-cursor');
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, nodes = [];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(24, Math.min(48, Math.round((w * h) / 32000)));
      while (nodes.length < count) nodes.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8 });
      nodes.length = count;
    }
    window.addEventListener('resize', resize);
    resize();

    const m = { x: -1000, y: -1000, tx: -1000, ty: -1000, hover: false, down: false };
    window.addEventListener('pointermove', (e) => {
      m.tx = e.clientX; m.ty = e.clientY;
      if (m.x < -900) { m.x = m.tx; m.y = m.ty; }
    }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      m.hover = !!(e.target.closest && e.target.closest('a, button, input, .project, .social, .cert, .chip'));
    });
    document.addEventListener('pointerleave', () => { m.tx = m.ty = -1000; m.x = m.y = -1000; });
    window.addEventListener('pointerdown', () => { m.down = true; });
    window.addEventListener('pointerup', () => { m.down = false; });

    let running = true;
    document.addEventListener('visibilitychange', () => {
      running = !document.hidden;
      if (running) requestAnimationFrame(frame);
    });

    const LINK = 80 * 80;
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      m.x += (m.tx - m.x) * 0.25;
      m.y += (m.ty - m.y) * 0.25;
      const reach = m.hover ? 200 : 130, reach2 = reach * reach;

      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        const dx = m.x - p.x, dy = m.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < reach2) {
          const a = 1 - Math.sqrt(d2) / reach;
          ctx.strokeStyle = `rgba(59,130,246,${a * 0.55})`;
          ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          p.x += dx * 0.008; p.y += dy * 0.008;
        }
        for (let j = i + 1; j < nodes.length; j++) {
          const q = nodes[j], ex = p.x - q.x, ey = p.y - q.y, e2 = ex * ex + ey * ey;
          if (e2 < LINK) {
            ctx.strokeStyle = `rgba(148,197,255,${(1 - Math.sqrt(e2) / 80) * 0.22})`;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
      }

      if (m.x > -900) {
        const r = m.down ? 3 : (m.hover ? 7 : 4);
        ctx.fillStyle = '#3b82f6';
        ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        if (m.hover) {
          ctx.strokeStyle = 'rgba(34,211,238,0.55)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(m.x, m.y, 22, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(59,130,246,0.08)'; ctx.fill();
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ========================================================= back to top
  function initBackToTop() {
    const btn = $('#backToTop');
    const ring = $('#progressRing');
    const C = 2 * Math.PI * 16;
    let ticking = false;
    const update = () => {
      ticking = false;
      const top = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, top / max) : 0;
      ring.style.strokeDashoffset = String(C * (1 - pct));
      btn.classList.toggle('show', top > 300);
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    update();
  }

  // ================================================================ copy
  function initCopy() {
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest && e.target.closest('[data-copy]');
      if (!btn) return;
      const text = btn.getAttribute('data-copy');
      try {
        await navigator.clipboard.writeText(text);
      } catch (err) {
        const ta = Object.assign(document.createElement('textarea'), { value: text });
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e2) {}
        ta.remove();
      }
      if (!btn.dataset.orig) btn.dataset.orig = btn.innerHTML;
      btn.innerHTML = '<i class="fa-solid fa-check"></i>' + (btn.textContent.trim() ? ' ' + t('copied') : '');
      setTimeout(() => { btn.innerHTML = btn.dataset.orig; delete btn.dataset.orig; }, 1400);
      toast(`${t('copied')}: ${text.length > 48 ? text.slice(0, 45).replace(/\s+/g, ' ') + '…' : text}`, 'success');
    });
  }

  function toast(text, status = 'success') {
    if (typeof Notify !== 'function') return;
    new Notify({ status, text, effect: 'slide', speed: 300, showIcon: true, autoclose: true, autotimeout: 2000, position: 'right bottom', gap: 10 });
  }

  // ============================================================ terminal
  function initTerminal() {
    const out = $('#termOut');
    const form = $('#termForm');
    const input = $('#termInput');
    const body = $('#termBody');
    if (!out || !form) return;

    const history = [];
    let hIdx = 0;
    let busy = false;

    const line = (html, cls = '') => {
      const d = document.createElement('div');
      d.className = 'ln ' + cls;
      d.innerHTML = html;
      out.appendChild(d);
      body.scrollTop = body.scrollHeight;
    };
    const echoCmd = (cmd) => line(`<span class="p">reikage@taunahn:~$</span> ${esc(cmd)}`, 'cmd');

    const BANNER = [
      '    ____       _ __ __                 ',
      '   / __ \\___  (_) //_/___ _____ ____   ',
      '  / /_/ / _ \\/ / ,< / __ `/ __ `/ _ \\  ',
      ' / _, _/  __/ / /| / /_/ / /_/ /  __/  ',
      '/_/ |_|\\___/_/_/ |_\\__,_/\\__, /\\___/   ',
      '                        /____/         '
    ].join('\n');

    const link = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label || url)}</a>`;

    const COMMANDS = {
      help: () => [
        '<span class="y">Lệnh có sẵn / available commands:</span>',
        '  <span class="c">whoami</span>      · ai đây?            <span class="c">neofetch</span>   · thông tin hệ thống',
        '  <span class="c">research</span>    · nghiên cứu         <span class="c">ace</span>        · ACE Cyber Security',
        '  <span class="c">about</span>       · giới thiệu         <span class="c">skills</span>     · kỹ năng',
        '  <span class="c">projects</span>    · dự án              <span class="c">ctf</span>        · thành tích CTF',
        '  <span class="c">certs</span>       · chứng chỉ          <span class="c">socials</span>    · liên hệ',
        '  <span class="c">blog</span>        · bài phân tích',
        '  <span class="c">music</span> [play|pause|next]          <span class="c">theme</span>      · sáng / tối',
        '  <span class="c">lang</span>        · VI / EN            <span class="c">clear</span>      · xoá màn hình',
        '<span class="m">  …và vài easter egg. Thử `cat flag.txt` xem 😉</span>'
      ].join('\n'),
      whoami: () => `<span class="g">reikage</span> — ${esc(data ? data.name : 'Phạm Tuấn Anh')} · ${esc(data ? L(data.title) : '')}`,
      about: () => esc(data ? L(data.about) : ''),
      neofetch: () => {
        const info = [
          `<span class="g">reikage</span>@<span class="g">taunahn.id.vn</span>`,
          '<span class="m">-------------------</span>',
          `<span class="b">Name</span>: ${esc(data ? data.name : '')}`,
          `<span class="b">Role</span>: ${esc(data ? L(data.title) : '')}`,
          `<span class="b">Startup</span>: ACE Cyber Security (founder)`,
          `<span class="b">Research</span>: Adversarial ML · Edge AI · SLM`,
          `<span class="b">Cert</span>: CTIGA — Red Team Leaders`,
          `<span class="b">Host</span>: Proxmox LXC · Node.js ${'Express'}`,
          `<span class="b">Music</span>: ${esc(window.Music ? (window.Music.title || '—') : '—')}`,
          `<span class="b">Uptime</span>: ${Math.floor(performance.now() / 1000)}s`
        ];
        const art = BANNER.split('\n');
        const rows = Math.max(art.length, info.length);
        const lines = [];
        for (let i = 0; i < rows; i++) lines.push(`<span class="c">${esc((art[i] || '').padEnd(40, ' '))}</span>${info[i] || ''}`);
        return lines.join('\n');
      },
      research: () => data ? data.research.map((r) => `<span class="${r.state === 'wip' ? 'y' : 'g'}">▸ ${esc(L(r.title))}</span> <span class="m">[${esc(L(r.status))}]</span>\n  ${esc(L(r.subtitle))}\n  ${r.metrics.map((m) => `<span class="c">${esc(m.value)}</span> ${esc(L(m.label))}`).join('  ·  ')}${r.url ? '\n  ' + link(r.url) : ''}`).join('\n') : '',
      ace: () => '<span class="y">ACE Cyber Security</span> — founder\n  ' + esc(data ? L(data.projects.find((p) => p.featured).desc) : '') + '\n  ' + link('https://acecyber.id.vn'),
      skills: () => data ? data.skills.map((g) => `<span class="y">${esc(L(g.group).padEnd(16))}</span> ${g.items.map(esc).join(' · ')}`).join('\n') : '',
      projects: () => data ? data.projects.map((p) => `<span class="g">▸ ${esc(p.name)}</span>  ${link(p.url)}\n  <span class="m">${esc(L(p.desc))}</span>`).join('\n') : '',
      ctf: () => data ? data.ctf.map((e) => `<span class="${e.podium ? 'y' : 'c'}">${esc(e.rank.padEnd(7))}</span> ${esc(e.event)} <span class="m">(${esc(e.score)})</span>`).join('\n') : '',
      certs: () => data ? data.certs.map((c) => `<span class="r">[${esc(c.short)}]</span> ${esc(c.name)} — ${esc(c.issuer)}\n  ${link(c.url, 'verify →')}`).join('\n') : '',
      socials: () => data ? data.socials.map((s) => `<span class="b">${esc(s.name.padEnd(12))}</span> ${link(s.url)}`).concat([`<span class="b">${'Email'.padEnd(12)}</span> <a href="mailto:${esc(data.contact.email)}">${esc(data.contact.email)}</a>`]).join('\n') : '',
      contact: () => COMMANDS.socials(),
      blog: () => { location.href = '/blog/'; return 'opening /blog/ …'; },
      ls: () => '<span class="b">projects/</span>  <span class="b">writeups/</span>  <span class="b">homelab/</span>  flag.txt  README.md',
      'cat': (args) => {
        const f = args[0] || '';
        if (f === 'flag.txt') return '<span class="g">flag{y0u_f0und_m3_n0w_g0_pl4y_s0m3_CTF}</span>\n<span class="m">// gửi flag này qua email để nhận một lời chào 👋</span>';
        if (f === 'README.md') return 'ReiKage — InfoSec student @ HUTECH. Gõ <span class="c">help</span> để xem lệnh.';
        if (!f) return 'cat: thiếu tên file';
        return `cat: ${esc(f)}: No such file or directory`;
      },
      sudo: () => '<span class="r">reikage is not in the sudoers file. This incident will be reported.</span>',
      rm: (args) => args.join(' ').includes('-rf') ? '<span class="r">Nice try. Hệ thống được bảo vệ bởi ReiKage 🛡️</span>' : 'rm: permission denied',
      echo: (args) => esc(args.join(' ')),
      date: () => new Date().toString(),
      pwd: () => '/home/reikage',
      exit: () => 'logout… đùa thôi, ở lại thêm chút đi 😄',
      history: () => history.map((h, i) => `${String(i + 1).padStart(4)}  ${esc(h)}`).join('\n'),
      music: (args) => {
        if (!window.Music) return 'music: audio not supported';
        const a = args[0];
        if (a === 'pause' || a === 'stop') { window.Music.pause(); return 'paused ⏸'; }
        if (a === 'next') { window.Music.next(); return `▶ now playing: ${esc(window.Music.title)}`; }
        if (a === 'play' || !a) { window.Music.play(); document.getElementById('player')?.classList.add('show'); return `▶ now playing: ${esc(window.Music.title)}`; }
        return 'usage: music [play|pause|next]';
      },
      theme: () => { $('#themeToggle').click(); return `theme → ${currentTheme()}`; },
      lang: () => { $('#langToggle').click(); return `lang → ${lang}`; },
      clear: () => { out.innerHTML = ''; return null; },
      banner: () => `<span class="c">${esc(BANNER)}</span>`
    };

    function run(raw) {
      const cmd = raw.trim();
      echoCmd(cmd);
      if (!cmd) return;
      history.push(cmd);
      hIdx = history.length;
      const [name, ...args] = cmd.split(/\s+/);
      const fn = COMMANDS[name.toLowerCase()];
      if (!fn) { line(`<span class="r">${esc(name)}: command not found</span> — gõ <span class="c">help</span>`); return; }
      const res = fn(args);
      if (res != null && res !== '') line(res);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (busy) return;
      const v = input.value;
      input.value = '';
      run(v);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') { if (hIdx > 0) { hIdx--; input.value = history[hIdx]; } e.preventDefault(); }
      else if (e.key === 'ArrowDown') { if (hIdx < history.length) { hIdx++; input.value = history[hIdx] || ''; } e.preventDefault(); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const v = input.value.trim().toLowerCase();
        const hits = Object.keys(COMMANDS).filter((k) => k.startsWith(v));
        if (hits.length === 1) input.value = hits[0] + ' ';
        else if (hits.length > 1) { echoCmd(input.value); line(hits.join('  ')); }
      } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
    });
    body.addEventListener('click', () => { if (!window.getSelection().toString()) input.focus({ preventScroll: true }); });

    // Boot demo: type "neofetch" when the terminal first scrolls into view
    const typeCmd = (cmd, done) => {
      busy = true;
      let i = 0;
      const step = () => {
        input.value = cmd.slice(0, ++i);
        if (i < cmd.length) setTimeout(step, 70 + Math.random() * 60);
        else setTimeout(() => { input.value = ''; run(cmd); busy = false; done && done(); }, 300);
      };
      step();
    };
    line('<span class="m">Last login: ' + new Date().toUTCString() + ' from 127.0.0.1</span>');
    const start = () => typeCmd('neofetch', () => line('<span class="m">Gõ <span class="c">help</span> để xem các lệnh · type <span class="c">help</span> for commands</span>'));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { io.disconnect(); setTimeout(start, 400); } }, { threshold: 0.4 });
      io.observe(body);
    } else start();
  }
})();
