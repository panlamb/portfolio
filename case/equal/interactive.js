/* Equal, −11% · interactive: drag the women's bar. It breaks at 88.9 %.
   Figure: EU unadjusted gender pay gap 11.1 % (Eurostat, 2024, provisional). 8 h × 11.1 % ≈ 53 min. */
(() => {
  const root = document.getElementById('eq-try');
  if (!root) return;
  const GAP = 0.111, LIMIT = 1 - GAP; // 0.889
  const bar = root.querySelector('.eq-bar.women .fill');
  const handle = root.querySelector('.eq-handle');
  const track = root.querySelector('.eq-bar.women');
  const crack = root.querySelector('.eq-crack');
  const read = root.querySelector('.eq-read b');
  const price = root.querySelector('.eq-price b');
  const note = root.querySelector('.eq-note');
  const reset = root.querySelector('.eq-reset');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let v = 0.42, broken = false, dragging = false;

  const fmt = (x) => x.toFixed(2);
  const draw = () => {
    bar.style.width = `${v * 100}%`;
    handle.style.left = `${v * 100}%`;
    read.textContent = fmt(v);
    price.textContent = `€${fmt(v)}`;
    handle.setAttribute('aria-valuenow', fmt(v));
    handle.setAttribute('aria-valuetext', `women ${fmt(v)} of men 1.00`);
  };
  const breakBar = () => {
    if (broken) return;
    broken = true; v = LIMIT; draw();
    root.classList.add('broken');
    crack.style.left = `${LIMIT * 100}%`;
    note.hidden = false;
    if (!reduce) track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'try-equal-break', title: 'Equal: bar broken', event: true });
  };
  const set = (x) => {
    if (broken) return;
    v = Math.max(0.05, Math.min(1, x));
    if (v >= LIMIT) breakBar(); else draw();
  };
  const fromEvent = (e) => { const r = track.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };

  handle.addEventListener('pointerdown', (e) => { dragging = true; handle.setPointerCapture(e.pointerId); root.classList.add('dragging'); });
  handle.addEventListener('pointermove', (e) => { if (dragging) set(fromEvent(e)); });
  const stop = () => { dragging = false; root.classList.remove('dragging'); };
  handle.addEventListener('pointerup', stop);
  handle.addEventListener('pointercancel', stop);
  track.addEventListener('pointerdown', (e) => { if (e.target !== handle) set(fromEvent(e)); });
  handle.addEventListener('keydown', (e) => {
    const k = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, End: 1, Home: -1 }[e.key];
    if (k === undefined) return;
    e.preventDefault(); set(e.key === 'End' ? 1 : e.key === 'Home' ? 0 : v + k);
  });
  reset.addEventListener('click', () => {
    broken = false; v = 0.42; root.classList.remove('broken'); note.hidden = true; draw(); handle.focus();
  });
  draw();
})();
