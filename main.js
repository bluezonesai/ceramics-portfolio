(() => {
  const WORKS = [2, 10, 13, 6, 12, 11, 9, 8, 1].map(n => `img/crop-${n}.jpg`);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;

  /* ---------- Loader ---------- */
  const loader = document.querySelector('.loader');
  let firstVisit = true;
  try { firstVisit = !sessionStorage.getItem('seen'); sessionStorage.setItem('seen', '1'); } catch (e) {}

  function start() {
    body.classList.add('ready');
    observe();
  }

  if (!loader || reduce || !firstVisit) {
    if (loader) loader.remove();
    body.classList.remove('is-loading');
    start();
  } else {
    const frame = loader.querySelector('.loader__frame');
    const count = loader.querySelector('.loader__count');
    const list = WORKS;
    const imgs = list.map(src => {
      const i = new Image();
      i.src = src; i.alt = ''; i.decoding = 'async';
      frame.appendChild(i);
      return i;
    });
    const duration = 2600;
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    let done = false;
    const run = () => {
      if (done) return; done = true;
      const t0 = performance.now();
      let shown = -1, z = 1, ended = false;
      const live = imgs.filter(im => im.complete && im.naturalWidth);
      const seq = live.length ? live : imgs;
      const slot = duration / seq.length;
      const update = fromFrame => {
        if (ended) return;
        const el = Math.max(0, performance.now() - t0);
        const p = Math.min(1, el / duration);
        const idx = Math.min(seq.length - 1, Math.floor(el / slot));
        if (idx !== shown) {
          seq[idx].style.zIndex = z++;   // newest photo fades in on top of the last
          seq[idx].classList.add('on');
          shown = idx;
        }
        count.textContent = String(Math.round(ease(p) * 100)).padStart(3, '0');
        if (p >= 1) { ended = true; clearInterval(backup); setTimeout(finish, 350); return; }
        if (fromFrame === true) requestAnimationFrame(() => update(true));
      };
      const backup = setInterval(() => update(false), 100); // keeps going even if animation frames pause
      requestAnimationFrame(() => update(true));
    };
    // wait until every photo has loaded (or 2.5s max) so no blank frames
    let pending = imgs.length;
    const one = () => { if (--pending <= 0) run(); };
    imgs.forEach(im => {
      if (im.complete && im.naturalWidth) one();
      else { im.addEventListener('load', one, { once: true }); im.addEventListener('error', () => { im.remove(); one(); }, { once: true }); }
    });
    setTimeout(run, 2500);
    // hard failsafe: never leave the loader on screen
    setTimeout(() => { if (document.body.contains(loader)) finish(); }, duration + 4000);

    let finished = false;
    function finish() {
      if (finished) return; finished = true;
      loader.classList.add('is-out');
      setTimeout(() => { body.classList.remove('is-loading'); start(); }, 550);
      setTimeout(() => loader.remove(), 1500);
    }
  }

  /* ---------- Page transitions ---------- */
  const curtain = document.createElement('div');
  curtain.className = 'curtain';
  body.appendChild(curtain);
  document.querySelectorAll('a[href$=".html"]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || reduce) return;
      const here = location.pathname.split('/').pop() || 'index.html';
      if (a.getAttribute('href') === here) { e.preventDefault(); return; }
      e.preventDefault();
      curtain.classList.add('is-in');
      setTimeout(() => { location.href = a.href; }, 400);
    });
  });
  window.addEventListener('pageshow', e => { if (e.persisted) curtain.classList.remove('is-in'); });

  /* ---------- Header: frosted bar once scrolled, tucks away scrolling down ---------- */
  const header = document.querySelector('.site-header');
  if (header) {
    let lastY = scrollY;
    const onScroll = () => {
      const y = Math.max(0, scrollY);
      header.classList.toggle('is-scrolled', y > 40);
      if (Math.abs(y - lastY) > 6) {
        const lbOpen = document.querySelector('.lightbox.open');
        header.classList.toggle('is-hidden', !lbOpen && y > lastY && y > 240);
        lastY = y;
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Scroll reveals ---------- */
  function observe() {
    const els = document.querySelectorAll('.reveal, .mask');
    if (reduce || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
    els.forEach(el => io.observe(el));
    // fallback: reveal anything on screen even if the observer is slow
    const check = () => els.forEach(el => {
      if (el.classList.contains('in')) return;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.95 && r.bottom > 0) el.classList.add('in');
    });
    requestAnimationFrame(check); setTimeout(check, 300);
    addEventListener('scroll', check, { passive: true });
  }

  /* ---------- Lightbox ---------- */
  const lb = document.querySelector('.lightbox');
  if (lb) {
    const lbImg = lb.querySelector('img');
    const lbCount = lb.querySelector('.lightbox__count');
    let set = [], at = 0, lastFocus = null;
    const show = () => {
      lbImg.src = set[at].src; lbImg.alt = set[at].alt;
      lbCount.textContent = `${at + 1} / ${set.length}`;
    };
    document.querySelectorAll('[data-gallery]').forEach(trigger => {
      trigger.addEventListener('click', () => {
        const piece = trigger.closest('.piece');
        set = [...piece.querySelectorAll('[data-gallery]')].map(t => ({ src: t.dataset.full, alt: t.querySelector('img').alt }));
        at = [...piece.querySelectorAll('[data-gallery]')].indexOf(trigger);
        show();
        lastFocus = trigger;
        lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false');
        body.style.overflow = 'hidden';
        lb.querySelector('.lightbox__close').focus();
      });
    });
    document.querySelectorAll('.piece__main').forEach(m => {
      const open = () => m.closest('.piece').querySelector('[data-gallery]').click();
      m.addEventListener('click', open);
      m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    const close = () => {
      lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true');
      body.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    };
    const move = d => { at = (at + d + set.length) % set.length; show(); };
    lb.querySelector('.lightbox__close').addEventListener('click', close);
    lb.querySelector('.prev').addEventListener('click', () => move(-1));
    lb.querySelector('.next').addEventListener('click', () => move(1));
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    document.addEventListener('keydown', e => {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    });
  }
})();
