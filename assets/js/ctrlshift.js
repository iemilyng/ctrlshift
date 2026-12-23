/* ==========================================================================
   ctrl+shift — shared interactions
   Navigation, scroll reveals, pointer depth, parallax, the ctrl+shift
   shortcut, reading progress and count-ups. Page-specific widgets live
   inline on their own page.
   ========================================================================== */
(function () {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');
  window.__cs = true;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const page = document.body.dataset.page || 'home';

  /* ─── HEADER: scrolled state ──────────────────────────────────────── */
  const header = document.querySelector('.site-header');
  function onScrollHeader() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  onScrollHeader();
  window.addEventListener('scroll', onScrollHeader, { passive: true });

  /* ─── ACTIVE NAV ──────────────────────────────────────────────────── */
  document.querySelectorAll('[data-nav="' + page + '"]').forEach(a => a.setAttribute('aria-current', 'page'));

  /* ─── MOBILE MENU ─────────────────────────────────────────────────── */
  const menuBtn = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-menu');
  function setMenu(open) {
    if (!menuBtn || !menu) return;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.classList.toggle('open', open);
    menu.inert = !open;
    document.body.classList.toggle('menu-open', open);
    if (open) { const first = menu.querySelector('a'); if (first) setTimeout(() => first.focus(), 60); }
  }
  if (menuBtn && menu) {
    menu.inert = true;
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
    });
    window.matchMedia('(min-width: 921px)').addEventListener('change', e => { if (e.matches) setMenu(false); });
  }

  /* ─── ISSUE SWITCHER ──────────────────────────────────────────────── */
  document.querySelectorAll('.issue-switcher').forEach(sw => {
    const btn = sw.querySelector('.issue-btn');
    const list = sw.querySelector('.issue-menu');
    if (!btn || !list) return;
    const items = () => Array.from(list.querySelectorAll('a'));
    function set(open, focusFirst) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      list.classList.toggle('open', open);
      if (open && focusFirst) items()[0].focus();
    }
    btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true', false));
    btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); set(true, true); } });
    list.addEventListener('keydown', e => {
      const all = items(); const i = all.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); all[(i - 1 + all.length) % all.length].focus(); }
      if (e.key === 'Escape') { set(false); btn.focus(); }
    });
    document.addEventListener('click', e => { if (!sw.contains(e.target)) set(false); });
    sw.addEventListener('focusout', e => { if (!sw.contains(e.relatedTarget)) set(false); });
  });

  /* ─── SCROLL REVEALS ──────────────────────────────────────────────────
     Major blocks opt in with [data-reveal]; groups opt in with
     [data-stagger], which tags their direct children so they arrive in
     sequence. Once revealed the attribute is removed so hover transforms
     on cards work normally. */
  document.querySelectorAll('[data-stagger]').forEach(group => {
    Array.from(group.children).forEach((child, i) => {
      if (child.matches('[hidden], script, template')) return;
      if (!child.hasAttribute('data-reveal')) child.setAttribute('data-reveal', '');
      child.style.setProperty('--i', Math.min(i, 8));
    });
  });

  function settle(el) {
    const delay = parseFloat(getComputedStyle(el).transitionDelay) * 1000 || 0;
    setTimeout(() => { el.removeAttribute('data-reveal'); el.style.removeProperty('--i'); }, 620 + delay);
  }
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    revealEls.forEach(el => { el.classList.add('is-in', 'visible'); el.removeAttribute('data-reveal'); });
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in', 'visible');
        settle(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(el => io.observe(el));
  }

  /* ─── COUNT-UP NUMBERS ────────────────────────────────────────────── */
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    const run = el => {
      const target = parseInt(el.dataset.count, 10) || 0;
      if (reduceMotion.matches) { el.textContent = target; return; }
      const start = performance.now(), dur = 900;
      (function tick(now) {
        const p = Math.min((now - start) / dur, 1);
        el.textContent = Math.round((1 - Math.pow(1 - p, 3)) * target);
        if (p < 1) requestAnimationFrame(tick);
      })(start);
    };
    const cio = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { run(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach(el => cio.observe(el));
  }

  /* ─── POINTER DEPTH (hero tiles) ──────────────────────────────────── */
  document.querySelectorAll('[data-depth-scope]').forEach(scope => {
    if (reduceMotion.matches || !finePointer.matches) return;
    let raf = 0, x = 0, y = 0;
    scope.addEventListener('pointermove', e => {
      const r = scope.getBoundingClientRect();
      x = ((e.clientX - r.left) / r.width - 0.5) * -14;
      y = ((e.clientY - r.top) / r.height - 0.5) * -14;
      if (!raf) raf = requestAnimationFrame(() => {
        scope.style.setProperty('--mx', x.toFixed(2));
        scope.style.setProperty('--my', y.toFixed(2));
        raf = 0;
      });
    });
    scope.addEventListener('pointerleave', () => {
      scope.style.setProperty('--mx', 0);
      scope.style.setProperty('--my', 0);
    });
  });

  /* ─── PARALLAX (decorative layers only) ───────────────────────────── */
  const parallax = Array.from(document.querySelectorAll('[data-parallax]'));
  if (parallax.length && !reduceMotion.matches) {
    let ticking = false;
    const update = () => {
      const vh = window.innerHeight;
      parallax.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const offset = (r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.parallax);
        el.style.translate = '0 ' + offset.toFixed(1) + 'px';
      });
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ─── READING PROGRESS ────────────────────────────────────────────── */
  const article = document.querySelector('[data-progress]');
  if (article) {
    const bar = document.createElement('div');
    bar.className = 'read-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    let ticking = false;
    const update = () => {
      const r = article.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      const p = Math.min(Math.max(-r.top / (total || 1), 0), 1);
      bar.style.setProperty('--p', p.toFixed(4));
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ─── TICKER: duplicate the list for a seamless loop ──────────────── */
  document.querySelectorAll('.ticker-track').forEach(track => {
    const list = track.querySelector('ul');
    if (!list || reduceMotion.matches) return;
    const clone = list.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('a').forEach(a => a.setAttribute('tabindex', '-1'));
    track.appendChild(clone);
  });

  /* ─── CTRL+SHIFT: press the pair on its own to jump to the next stop ──
     Fires on release, and only if no other key joined the combo, so
     shortcuts like Ctrl+Shift+T keep working. */
  (function () {
    const journey = ['index.html', 'frequency.html', 'launchpad.html', 'think-tank.html', 'rethink-work.html', 'in-the-field.html'];
    const labels = { 'index.html': 'Home', 'frequency.html': 'Frequency', 'launchpad.html': 'Launchpad', 'think-tank.html': 'Think Tank', 'rethink-work.html': 'Rethink Work', 'in-the-field.html': 'In the Field' };
    const pageMap = { home: 'index.html', frequency: 'frequency.html', launchpad: 'launchpad.html', 'think-tank': 'think-tank.html', toolbox: 'rethink-work.html', 'in-the-field': 'in-the-field.html' };
    const current = pageMap[page] || 'index.html';
    const next = journey[(journey.indexOf(current) + 1) % journey.length];
    let ctrl = false, shift = false, armed = false, spoiled = false;

    function flash(label) {
      const el = document.createElement('div');
      el.className = 'shift-flash';
      el.setAttribute('role', 'status');
      el.innerHTML = 'ctrl<span class="plus">+</span>shift &rarr; ' + label;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('show'));
    }
    function typing(t) { return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }

    window.addEventListener('keydown', e => {
      if (e.key === 'Control') ctrl = true;
      else if (e.key === 'Shift') shift = true;
      else spoiled = true;
      if (ctrl && shift) armed = true;
    });
    window.addEventListener('keyup', e => {
      if (e.key === 'Control' || e.key === 'Shift') {
        if (armed && !spoiled && !typing(document.activeElement)) {
          armed = false;
          flash(labels[next]);
          setTimeout(() => { window.location.href = next; }, reduceMotion.matches ? 120 : 420);
        }
        if (e.key === 'Control') ctrl = false; else shift = false;
        if (!ctrl && !shift) { armed = false; spoiled = false; }
      }
    });
    window.addEventListener('blur', () => { ctrl = shift = armed = spoiled = false; });
  })();

  /* ─── Launchpad helper kept global for inline handlers ────────────── */
  window.addToCalendar = function (url) { window.open(url, '_blank', 'noopener'); };
})();
