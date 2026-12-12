/* Site motion + player. One easing everywhere: cubic-bezier(.2,.7,.2,1). */
(() => {
  const d = document, root = d.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!reduce) root.classList.add('anim');
  if (fine) root.classList.add('fine');

  /* ── Cookie-free stats (GoatCounter events): what gets played, finished, reached ── */
  const gc = (path, title) => { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title: title || path, event: true }); } catch (e) {} };
  const slug = (src) => (src || '').split('/').pop().replace(/\.mp4$/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { gc(`reach-${e.target.id}`, `Scrolled to ${e.target.id}`); seen.unobserve(e.target); }
    }), { threshold: 0.25 });
    ['work', 'lab', 'clients', 'info', 'contact'].forEach((id) => { const el = d.getElementById(id); if (el) seen.observe(el); });
  }

  /* ── Videos: load only what is near the screen ───────────────────── */
  // Card posters load as they come near the screen, so the first paint is not held up by every thumbnail.
  const posters = [...d.querySelectorAll('video[data-poster]')];
  const setPoster = (v) => { v.poster = v.dataset.poster; v.removeAttribute('data-poster'); };
  if ('IntersectionObserver' in window) {
    const po = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { setPoster(e.target); po.unobserve(e.target); } }), { rootMargin: '800px 0px' });
    posters.forEach((v) => po.observe(v));
  } else posters.forEach(setPoster);
  const load = (v) => { if (!v.src) v.src = v.dataset.src; };
  const play = (v) => { load(v); const p = v.play(); if (p) p.catch(() => {}); };
  const vids = [...d.querySelectorAll('video[data-src]')];
  // Desktop: cards start on hover. Phones: cards play while on screen.
  const hoverVids = fine ? vids.filter((v) => v.closest('.project')) : [];
  const autoVids = vids.filter((v) => !hoverVids.includes(v));
  let playerOpen = false;

  if (!reduce) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (playerOpen) return;
        e.isIntersecting ? play(e.target) : e.target.pause();
      }), { rootMargin: '200px 0px', threshold: 0.01 });
      autoVids.forEach((v) => io.observe(v));
      const pre = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.preload = 'auto'; load(e.target); pre.unobserve(e.target); }
      }), { rootMargin: '300px 0px' });
      hoverVids.forEach((v) => pre.observe(v));
    } else autoVids.forEach(play);
    hoverVids.forEach((v) => {
      const card = v.closest('.project');
      card.addEventListener('mouseenter', () => play(v));
      card.addEventListener('mouseleave', () => v.pause());
    });
  }

  /* ── Hero mask: footage fades into "between." once it plays ──────── */
  const mask = d.querySelector('.mask-word video');
  if (mask) mask.addEventListener('playing', () => mask.classList.add('on'), { once: true });

  /* ── Scroll choreography ─────────────────────────────────────────── */
  if (!reduce) {
    // Split headings into words that rise from behind a mask line.
    let i = 0;
    const wrap = (node) => {
      const w = d.createElement('span'); w.className = 'w';
      const wi = d.createElement('span'); wi.className = 'wi'; wi.style.setProperty('--i', i++);
      node.replaceWith(w); wi.appendChild(node); w.appendChild(wi);
    };
    const split = (el) => {
      [...el.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = d.createDocumentFragment();
          parts.forEach((t) => {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(d.createTextNode(' ')); return; }
            const w = d.createElement('span'); w.className = 'w';
            const wi = d.createElement('span'); wi.className = 'wi'; wi.style.setProperty('--i', i++);
            wi.textContent = t; w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeName === 'EM' || n.nodeName === 'B') split(n);
        else if (n.nodeName !== 'BR') wrap(n);
      });
    };
    d.querySelectorAll('.hero-title, .section-head .label, .about-lead, .contact-title').forEach((el) => { i = 0; split(el); el.classList.add('split'); });

    const groups = '.section-head, .about-lead, .contact-title, .hero-foot, .reel-wrap, .about-cols, .about-info, .contact-grid';
    d.querySelectorAll(groups).forEach((el) => el.classList.add('rv'));
    d.querySelectorAll('.project, .clients-list .cell, .lab-item').forEach((el) => el.classList.add('rv', 'rv-item'));

    const rio = new IntersectionObserver((es) => {
      es.filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((e, k) => {
          if (e.target.classList.contains('rv-item')) e.target.style.setProperty('--d', `${Math.min(k, 8) * 70}ms`);
          e.target.classList.add('in'); rio.unobserve(e.target);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    d.querySelectorAll('.rv').forEach((el) => rio.observe(el));

    const hero = d.querySelector('.hero');
    // Start the hero at once (it no longer waits for the web fonts): the title is the largest paint on the page.
    requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('in')));
  }

  /* ── Cursor followers (desktop) ──────────────────────────────────── */
  const disc = d.querySelector('.cursor-play'), prev = d.querySelector('.cursor-preview');
  if (fine) {
    let mx = 0, my = 0, x = 0, y = 0, px = 0, py = 0, raf = 0;
    const tick = () => {
      x += (mx - x) * 0.22; y += (my - y) * 0.22;
      const vx = mx - px; px += vx * 0.12; py += (my - py) * 0.12;
      disc.style.transform = `translate(${x}px, ${y}px)`;
      const rot = reduce ? 0 : Math.max(-8, Math.min(8, (mx - px) * 0.06));
      prev.style.transform = `translate(${px}px, ${py}px) rotate(${rot}deg)`;
      raf = (Math.abs(mx - x) + Math.abs(my - y) + Math.abs(mx - px) + Math.abs(my - py) > 0.3) ? requestAnimationFrame(tick) : 0;
    };
    addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    d.querySelectorAll('.project .thumb, .lab-film .thumb').forEach((t) => {
      const rt = t.querySelector('.thumb-runtime');
      t.addEventListener('mouseenter', (e) => { x = mx = e.clientX; y = my = e.clientY; disc.querySelector('b').textContent = rt ? rt.textContent : ''; disc.classList.add('on'); });
      t.addEventListener('mouseleave', () => disc.classList.remove('on'));
    });
    const img = prev.querySelector('img');
    d.querySelectorAll('.cell.has-work').forEach((c) => {
      c.addEventListener('mouseenter', (e) => { if (!px) { px = mx = e.clientX; py = my = e.clientY; } img.src = c.dataset.preview; prev.classList.add('on'); });
      c.addEventListener('mouseleave', () => prev.classList.remove('on'));
    });
  }


  /* ── Filters: reflow cards with a FLIP move ──────────────────────── */
  const cards = [...d.querySelectorAll('.grid .project')];
  let filter = 'all';
  d.querySelectorAll('.filters button').forEach((btn) => btn.addEventListener('click', () => {
    const f = filter = btn.dataset.f;
    gc(`filter-${f}`, `Filter: ${f}`);
    d.querySelectorAll('.filters button').forEach((b) => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', b === btn); });
    const before = new Map(cards.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]));
    cards.forEach((c) => { c.hidden = !(f === 'all' || (c.dataset.cat || '').split(' ').includes(f)); c.classList.add('in'); });
    if (reduce) return;
    cards.filter((c) => !c.hidden).forEach((c, k) => {
      const a = before.get(c), b = c.getBoundingClientRect();
      const kf = a ? [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }]
                   : [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }];
      c.animate(kf, { duration: 700, delay: a ? 0 : 120 + k * 50, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    });
  }));

  /* ── Player ──────────────────────────────────────────────────────── */
  const player = d.getElementById('player');
  const pv = player.querySelector('.p-video'), stage = player.querySelector('.player-stage');
  const links = [...d.querySelectorAll('a[data-play]')];
  const items = links.map((a) => {
    const card = a.closest('.project');
    const txt = (sel) => { const n = card && card.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; };
    return {
      a, src: a.getAttribute('href'),
      num: a.dataset.num || txt('.meta .num').replace(/\s*·.*$/, ''),
      title: a.dataset.title || txt('.meta .title'),
      tags: a.dataset.tags || [txt('.thumb-cap'), txt('.meta .tags')].filter(Boolean).join(' / '),
    };
  });
  let cur = -1, lastFocus = null, pushed = false, wasPlaying = [];
  const rectOf = (el) => {
    const r = el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    return `inset(${Math.max(0, r.top)}px ${Math.max(0, vw - r.right)}px ${Math.max(0, vh - r.bottom)}px ${Math.max(0, r.left)}px round 6px)`;
  };
  const fill = (k) => {
    const it = items[k]; cur = k;
    player.querySelector('.p-num').textContent = it.num;
    player.querySelector('.p-title').textContent = it.title;
    player.querySelector('.p-tags').textContent = it.tags;
    const vis = items.filter(shown);
    player.querySelector('.p-count').textContent = `${String(vis.indexOf(it) + 1).padStart(2, '0')} / ${String(vis.length).padStart(2, '0')}`;
    pv.src = it.src; pv.muted = false; pv.dataset.half = '';
    gc(`play-${slug(it.src)}`, `Play: ${it.title}`);
    const p = pv.play(); if (p) p.catch(() => {});
  };
  const open = (k) => {
    if (playerOpen) return fill(k);
    playerOpen = true; lastFocus = d.activeElement;
    wasPlaying = vids.filter((v) => !v.paused); wasPlaying.forEach((v) => v.pause());
    player.hidden = false; root.classList.add('player-open');
    const thumb = items[k].a.querySelector('.thumb') || items[k].a;
    if (!reduce) { player.style.clipPath = rectOf(thumb); player.getBoundingClientRect(); }
    player.classList.add('show'); player.style.clipPath = 'inset(0 0 0 0 round 0px)';
    fill(k);
    history.pushState({ player: 1 }, ''); pushed = true;
    player.querySelector('.p-close').focus({ preventScroll: true });
  };
  const close = (fromPop) => {
    if (!playerOpen) return;
    playerOpen = false; pv.pause();
    const thumb = items[cur].a.querySelector('.thumb') || items[cur].a;
    if (!reduce) player.style.clipPath = rectOf(thumb);
    player.classList.remove('show');
    setTimeout(() => {
      player.hidden = true; pv.removeAttribute('src'); pv.load(); root.classList.remove('player-open');
      wasPlaying.forEach((v) => { const p = v.play(); if (p) p.catch(() => {}); });
    }, reduce ? 0 : 550);
    if (pushed && !fromPop) history.back();
    pushed = false;
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };
  const shown = (it) => (filter === 'all' || it.a.closest('.project')) && !it.a.closest('.project[hidden]');
  pv.addEventListener('timeupdate', () => {
    if (!pv.dataset.half && pv.duration && pv.currentTime / pv.duration > 0.5) { pv.dataset.half = '1'; gc(`half-${slug(pv.src)}`, `Watched half: ${items[cur].title}`); }
  });
  pv.addEventListener('ended', () => gc(`complete-${slug(pv.src)}`, `Watched to the end: ${items[cur].title}`));
  const step = (n) => {
    const vis = items.map((it, k) => k).filter((k) => shown(items[k]));
    const at = Math.max(0, vis.indexOf(cur));
    const k = vis[(at + n + vis.length) % vis.length];
    stage.classList.add('swap');
    setTimeout(() => { fill(k); stage.classList.remove('swap'); }, reduce ? 0 : 180);
  };
  links.forEach((a, k) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); open(k);
  }));
  const byKey = (key) => items.findIndex((it) => it.src.includes(`/${key}`));
  d.querySelectorAll('.cell.has-work').forEach((c) => {
    const go = () => { prev && prev.classList.remove('on'); const k = byKey(c.dataset.open); if (k > -1) open(k); };
    c.addEventListener('click', go);
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  player.querySelector('.p-close').addEventListener('click', () => close());
  player.querySelector('.p-prev').addEventListener('click', () => step(-1));
  player.querySelector('.p-next').addEventListener('click', () => step(1));
  addEventListener('popstate', () => { if (playerOpen) { pushed = false; close(true); } });
  d.addEventListener('keydown', (e) => {
    if (!playerOpen) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' && e.target !== pv) step(1);
    else if (e.key === 'ArrowLeft' && e.target !== pv) step(-1);
    else if (e.key === 'Tab') { // keep focus inside the player
      const f = [...player.querySelectorAll('button, video')];
      const i2 = f.indexOf(d.activeElement);
      if (e.shiftKey && i2 <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i2 === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  let sx = null;
  stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 70) step(dx < 0 ? 1 : -1);
  });
})();
