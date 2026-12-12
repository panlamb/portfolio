/* Lab: click a stage to enlarge it; drag, swipe, arrows or keys turn the stages like a carousel (it wraps round). */
(() => {
  const d = document, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gc = (path, title) => { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title, event: true }); };
  const box = d.createElement('div');
  box.className = 'lbx'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = `
    <div class="lbx-top"><span class="lbx-title"></span><span class="lbx-count" aria-live="polite"></span><button type="button" class="lbx-close" aria-label="Close">Close ✕</button></div>
    <div class="lbx-view"><div class="lbx-track"></div></div>
    <button type="button" class="lbx-arrow prev" aria-label="Previous stage">←</button>
    <button type="button" class="lbx-arrow next" aria-label="Next stage">→</button>
    <p class="lbx-hint">Drag, swipe or use ← → · Esc to close</p>`;
  d.body.appendChild(box);
  const view = box.querySelector('.lbx-view'), track = box.querySelector('.lbx-track');
  const titleEl = box.querySelector('.lbx-title'), countEl = box.querySelector('.lbx-count');
  let slides = [], n = 0, pos = 0, target = 0, raf = 0, last = null, sw = 0, slug = '';

  const wrap = (x) => { const h = n / 2; return ((((x + h) % n) + n) % n) - h; };
  const layout = () => { sw = Math.min(innerWidth * 0.84, innerHeight * 0.74, 1400); slides.forEach((s) => { s.style.width = sw + 'px'; }); };
  const render = () => {
    slides.forEach((s, i) => {
      const o = n > 2 ? wrap(i - pos) : i - pos, a = Math.abs(o);
      s.style.transform = `translate(-50%, -50%) translateX(${o * (sw + 40)}px) scale(${1 - Math.min(a, 1) * 0.14})`;
      s.style.opacity = a > 1.6 ? 0 : 1 - Math.min(a, 1) * 0.6;
      s.style.zIndex = String(10 - Math.round(a));
      s.setAttribute('aria-hidden', a > 0.5 ? 'true' : 'false');
    });
    const k = ((Math.round(pos) % n) + n) % n;
    countEl.innerHTML = `${String(k + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}<i> · ${slides[k].dataset.cap}</i>`;
  };
  const tick = () => {
    pos += (target - pos) * 0.18;
    if (Math.abs(target - pos) < 0.001) { pos = target; raf = 0; render(); return; }
    render(); raf = requestAnimationFrame(tick);
  };
  const go = (t) => { target = n > 2 ? t : Math.max(0, Math.min(n - 1, t)); if (reduce) { pos = target; render(); } else if (!raf) raf = requestAnimationFrame(tick); };

  const open = (list, k) => {
    const item = list.closest('.lab-item');
    slug = (item.querySelector('.lab-title').textContent || '').trim();
    titleEl.textContent = slug;
    box.setAttribute('aria-label', `${slug}: stages`);
    track.innerHTML = '';
    slides = [...list.querySelectorAll('li')].map((li) => {
      const img = li.querySelector('img'), cap = li.querySelector('span').textContent.trim();
      const f = d.createElement('figure'); f.className = 'lbx-slide'; f.dataset.cap = cap;
      f.innerHTML = `<img alt="" draggable="false"><figcaption></figcaption>`;
      f.querySelector('img').src = img.src.replace('/lab/', '/lab/large/');
      f.querySelector('img').alt = img.alt;
      f.querySelector('figcaption').textContent = cap;
      track.appendChild(f); return f;
    });
    n = slides.length; pos = target = k; layout(); render();
    last = d.activeElement; box.hidden = false; d.documentElement.classList.add('lbx-open');
    requestAnimationFrame(() => box.classList.add('show'));
    box.querySelector('.lbx-close').focus({ preventScroll: true });
    gc(`lab-zoom-${slug.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, `Lab zoom: ${slug}`);
  };
  const close = () => {
    box.classList.remove('show'); d.documentElement.classList.remove('lbx-open');
    setTimeout(() => { box.hidden = true; track.innerHTML = ''; }, reduce ? 0 : 300);
    if (last) last.focus({ preventScroll: true });
  };

  d.querySelectorAll('.lab-steps').forEach((list) => {
    list.querySelectorAll('li').forEach((li, k) => {
      const img = li.querySelector('img');
      const b = d.createElement('button'); b.type = 'button'; b.className = 'lab-zoom';
      b.setAttribute('aria-label', `Enlarge: ${li.querySelector('span').textContent.trim()}`);
      img.replaceWith(b); b.appendChild(img);
      b.addEventListener('click', () => open(list, k));
    });
  });

  // drag / swipe
  let down = false, x0 = 0, p0 = 0, moved = 0, vx = 0, lx = 0, lt = 0;
  view.addEventListener('pointerdown', (e) => {
    down = true; moved = 0; x0 = lx = e.clientX; lt = performance.now(); p0 = pos; vx = 0;
    view.setPointerCapture(e.pointerId); box.classList.add('dragging');
    cancelAnimationFrame(raf); raf = 0;
  });
  view.addEventListener('pointermove', (e) => {
    if (!down) return;
    const now = performance.now(), dx = e.clientX - x0;
    vx = (e.clientX - lx) / Math.max(1, now - lt); lx = e.clientX; lt = now;
    moved = Math.max(moved, Math.abs(dx));
    let p = p0 - dx / (sw + 40);
    if (n <= 2) p = Math.max(-0.25, Math.min(n - 0.75, p));
    pos = target = p; render();
  });
  const up = () => {
    if (!down) return; down = false; box.classList.remove('dragging');
    const fling = Math.abs(vx) > 0.4 ? -Math.sign(vx) : 0;
    go(Math.round(pos + fling * 0.5));
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('click', (e) => { if (moved < 6 && e.target === view) close(); });

  box.querySelector('.prev').addEventListener('click', () => go(Math.round(target) - 1));
  box.querySelector('.next').addEventListener('click', () => go(Math.round(target) + 1));
  box.querySelector('.lbx-close').addEventListener('click', close);
  addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') go(Math.round(target) + 1);
    else if (e.key === 'ArrowLeft') go(Math.round(target) - 1);
    else if (e.key === 'Tab') {
      const f = [...box.querySelectorAll('button')]; const i = f.indexOf(d.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  addEventListener('resize', () => { if (!box.hidden) { layout(); render(); } });
})();
