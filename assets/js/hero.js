/* ═══════════════════════════════════════════════════════════════════════
   HOME HERO — press-to-shift keycaps, shapes that
   make room, and a scroll opening.
   Works without it: the hero is complete and readable as static markup.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const hero = document.getElementById('hero');
  if (!hero) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const moving = () => !reduce.matches;

  const tip = hero.querySelector('.hx-tip');
  const ctrlBtn = hero.querySelector('.hx-key--ctrl');
  const shiftBtn = hero.querySelector('.hx-key--shift');
  const plus = hero.querySelector('.hx-plus');
  const prompt = hero.querySelector('.hx-prompt');
  const promptText = hero.querySelector('.hx-prompt-t');
  const live = document.getElementById('hx-live');
  const cursor = hero.querySelector('.hx-cursor');

  /* ─── SWAP DISTANCES: in the shifted state each key takes the other's slot ─── */
  function measure() {
    const c = ctrlBtn.parentElement, s = shiftBtn.parentElement;
    // offset* ignores transforms, so these are the resting slots
    ctrlBtn.style.setProperty('--sx', (s.offsetLeft + s.offsetWidth - c.offsetLeft - c.offsetWidth) + 'px');
    ctrlBtn.style.setProperty('--sy', (s.offsetTop + s.offsetHeight - c.offsetTop - c.offsetHeight) + 'px');
    shiftBtn.style.setProperty('--sx', (c.offsetLeft - s.offsetLeft) + 'px');
    shiftBtn.style.setProperty('--sy', (c.offsetTop - s.offsetTop) + 'px');
    // the + moves along so it stays centred in the new gap
    plus.style.setProperty('--sx', (s.offsetWidth - c.offsetWidth) + 'px');
  }
  measure();
  if (document.fonts) document.fonts.ready.then(measure);
  window.addEventListener('resize', measure);

  /* ─── SPRINGS: the shapes make room for the cursor ─── */
  const springs = [];
  function spring(el, extra) {
    const s = Object.assign({ el, k: 0.06, damp: 0.78, tilt: 0, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, tx: 0, ty: 0, tr: 0 }, extra);
    springs.push(s);
    return s;
  }
  const bits = Array.from(hero.querySelectorAll('.bit')).map((el, i) =>
    spring(el.querySelector('.bit-move'), { kind: 'bit', wrap: el, i, tilt: 1 }));

  let raf = 0;
  function tick() {
    raf = 0;
    let busy = false;
    for (const s of springs) {
      s.vx = (s.vx + (s.tx - s.x) * s.k) * s.damp;
      s.vy = (s.vy + (s.ty - s.y) * s.k) * s.damp;
      s.vr = (s.vr + (s.tr - s.r) * s.k) * s.damp;
      s.x += s.vx; s.y += s.vy; s.r += s.vr;
      if (Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vr) > 0.02 ||
          Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.tr - s.r) > 0.05) busy = true;
      s.el.style.translate = s.x.toFixed(2) + 'px ' + s.y.toFixed(2) + 'px';
      if (s.tilt) s.el.style.rotate = s.r.toFixed(2) + 'deg';
    }
    if (busy) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && moving()) raf = requestAnimationFrame(tick); };

  function kick(s, power) {
    if (!moving()) return;
    s.vr += (s.i % 2 ? 1 : -1) * power;
    s.vy -= power * 0.4;
    wake();
  }

  function aim(clientX, clientY) {
    for (const b of bits) {
      // the wrapper's rect excludes the spring offset, so this is the resting centre
      const br = b.wrap.getBoundingClientRect();
      const bx = br.left + br.width / 2 - clientX, by = br.top + br.height / 2 - clientY;
      const d = Math.hypot(bx, by) || 1, R = 130;
      // eases off right next to the cursor so a shape can still be hovered for its tip
      const f = d < R ? Math.min(Math.pow(1 - d / R, 2) * 34, d * 0.3) : 0;
      b.tx = bx / d * f; b.ty = by / d * f; b.tr = f * 0.5 * (b.i % 2 ? 1 : -1);
    }
    wake();
  }
  function rest() { springs.forEach(s => { s.tx = s.ty = s.tr = 0; }); wake(); }

  /* ─── TIPS on the shapes (hover on desktop, tap on touch) ────────── */
  let tipTimer = 0;
  function showTip(b) {
    const text = b.wrap.dataset.tip;
    if (!text) return;
    const hr = hero.getBoundingClientRect(), r = b.wrap.getBoundingClientRect();
    tip.textContent = text;
    tip.style.left = (r.left + r.width / 2 - hr.left) + 'px';
    tip.style.top = (r.top - hr.top) + 'px';
    tip.classList.add('show');
    clearTimeout(tipTimer);
  }
  function hideTip(delay) { clearTimeout(tipTimer); tipTimer = setTimeout(() => tip.classList.remove('show'), delay || 0); }
  bits.forEach(b => {
    b.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { kick(b, 10); showTip(b); } });
    b.el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideTip(); });
    b.el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { kick(b, 12); showTip(b); hideTip(1600); } });
  });

  /* ─── SHIFT: reorganise the composition ──────────────────────────── */
  let shifted = false;
  function setShift(on) {
    shifted = on;
    hero.dataset.state = on ? 'shifted' : 'usual';
    shiftBtn.setAttribute('aria-pressed', String(on));
    live.textContent = on ? 'Perspective shifted' : 'Back to the usual view';
    bits.forEach(b => kick(b, 6));
  }

  /* ─── CTRL: a nudge, not a navigation ────────────────────────────── */
  const prompts = ['Try something new.', 'Stay curious.', 'Ask why, twice.', 'Question the default.', 'Start small. Then shift.'];
  let promptAt = 0;
  function nudge() {
    const text = prompts[promptAt++ % prompts.length];
    promptText.textContent = text;
    live.textContent = text;
    prompt.classList.remove('is-new');
    void prompt.offsetWidth; // restart the fade-in
    prompt.classList.add('is-new');
  }

  /* ─── PRESS FEEL: down on press, spring back on release ──────────── */
  function down(btn, on) {
    btn.classList.toggle('is-down', on);
    cursor.classList.toggle('down', on);
  }
  function tap(btn) { down(btn, true); setTimeout(() => down(btn, false), 130); }
  [ctrlBtn, shiftBtn].forEach(btn => {
    btn.addEventListener('pointerdown', () => down(btn, true));
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => btn.addEventListener(t, () => down(btn, false)));
  });
  shiftBtn.addEventListener('click', e => { if (e.detail === 0) tap(shiftBtn); setShift(!shifted); });
  ctrlBtn.addEventListener('click', e => { if (e.detail === 0) tap(ctrlBtn); nudge(); });

  /* ─── PHYSICAL SHIFT: a clean tap of Shift alone, while the hero has focus or fills the view.
     Shift+Tab, Shift+arrows, Shift+click and ctrl+shift (the site shortcut) are left alone. ─── */
  let clean = false;
  function heroActive() {
    const a = document.activeElement;
    if (a && hero.contains(a)) return true;
    if (a && a !== document.body) return false;
    return hero.getBoundingClientRect().bottom > window.innerHeight * 0.6;
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Shift' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && heroActive()) {
      clean = true; down(shiftBtn, true);
    } else if (e.key !== 'Shift' && clean) {
      clean = false; down(shiftBtn, false);
    }
  });
  document.addEventListener('keyup', e => {
    if (e.key !== 'Shift') return;
    down(shiftBtn, false);
    if (clean) { clean = false; setShift(!shifted); }
  });
  document.addEventListener('pointerdown', () => { if (clean) { clean = false; down(shiftBtn, false); } }, true);
  window.addEventListener('blur', () => { clean = false; down(shiftBtn, false); down(ctrlBtn, false); });

  /* ─── POINTER (desktop only) ─────────────────────────────────────── */
  if (fine.matches && moving()) {
    hero.classList.add('has-cursor');
    hero.addEventListener('pointermove', e => {
      aim(e.clientX, e.clientY);
      const key = e.target.closest && e.target.closest('.hx-key');
      cursor.style.setProperty('--cx', e.clientX + 'px');
      cursor.style.setProperty('--cy', e.clientY + 'px');
      cursor.classList.toggle('on', !!key);
      if (key) cursor.firstElementChild.textContent = key.dataset.cursor;
    });
    hero.addEventListener('pointerleave', () => {
      rest();
      cursor.classList.remove('on');
    });
  }

  /* ─── SCROLL: the hero opens up as you leave it ──────────────────── */
  let sraf = 0;
  function onScroll() {
    if (sraf || !moving()) return;
    sraf = requestAnimationFrame(() => {
      sraf = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight * 0.85)));
      hero.style.setProperty('--p', p.toFixed(3));
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (reduce.addEventListener) reduce.addEventListener('change', () => {
    if (reduce.matches) { hero.style.setProperty('--p', 0); rest(); }
  });
})();
