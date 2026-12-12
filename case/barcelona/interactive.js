/* Cerdà, 04:12 · interactive: knock on doors in Dreta de l'Eixample.
   29,001 dwellings, 18,967 of them someone's habitual residence, so 10,034 (34.6 %) are not.
   Source: Ajuntament de Barcelona, cadastre × padró, 2024 data (reported by Ara, 26 Jan 2026).
   Dots are placed by share, not by address: which door is which is random, the count is exact. */
(() => {
  const root = document.getElementById('bcn-try');
  if (!root) return;
  const TOTAL = 29001, MAIN = 18967, EMPTY = TOTAL - MAIN; // 10,034
  const cv = root.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const tally = root.querySelector('.bcn-tally');
  const showBtn = root.querySelector('.bcn-show');
  const resetBtn = root.querySelector('.bcn-reset');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WARM = '#FFB35C', DIM = '#2b3240', HIT = '#BFE6FF';

  // seeded random, so the page looks the same on every visit
  let seed = 1859;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Cerdà block: 113.3 m, streets 20 m, chamfered corners; homes sit in the built ring round the courtyard
  const B = 113.3, S = 20, P = B + S, CH = 20, RING = 30;
  const COLS = 13, ROWS = 9, NB = COLS * ROWS;
  const inBlock = (x, y) => {
    if (x < 0 || y < 0 || x > B || y > B) return false;
    const cx = Math.min(x, B - x), cy = Math.min(y, B - y);
    if (cx + cy < CH) return false; // chamfer
    return cx < RING || cy < RING; // ring, open courtyard
  };
  const tpl = [];
  for (let y = 0; y <= B; y += 3.6) for (let x = 0; x <= B; x += 3.6) if (inBlock(x + 1.8, y + 1.8)) tpl.push([x + 1.8, y + 1.8]);
  for (let i = tpl.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tpl[i], tpl[j]] = [tpl[j], tpl[i]]; }

  const pts = new Float32Array(TOTAL * 2);
  let k = 0;
  for (let b = 0; b < NB; b++) {
    const n = Math.floor(TOTAL / NB) + (b < TOTAL % NB ? 1 : 0);
    const ox = (b % COLS) * P, oy = Math.floor(b / COLS) * P;
    for (let i = 0; i < n; i++) { const t = tpl[i % tpl.length]; pts[k * 2] = ox + t[0]; pts[k * 2 + 1] = oy + t[1]; k++; }
  }
  // which homes are not anyone's main home: exactly EMPTY of them, spread at random
  const empty = new Uint8Array(TOTAL);
  const order = Array.from({ length: TOTAL }, (_, i) => i);
  for (let i = TOTAL - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < EMPTY; i++) empty[order[i]] = 1;

  const shown = new Uint8Array(TOTAL); // 1 = revealed
  let knocks = 0, found = 0, last = -1, all = false;
  const W = COLS * P - S, H = ROWS * P - S, ANG = -Math.PI / 4;
  let scale = 1, tx = 0, ty = 0, dpr = 1, cw = 0, ch = 0, dot = 1.6;

  const layout = () => {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); cw = r.width; ch = r.height;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    const c = Math.cos(ANG), s = Math.sin(ANG);
    const bw = Math.abs(W * c) + Math.abs(H * s), bh = Math.abs(W * s) + Math.abs(H * c);
    scale = Math.min(cw / bw, ch / bh) * 0.98; tx = cw / 2; ty = ch / 2;
    dot = Math.max(1.2, 3.6 * scale * 0.8);
    draw();
  };
  const toScreen = (x, y) => {
    const dx = (x - W / 2) * scale, dy = (y - H / 2) * scale;
    const c = Math.cos(ANG), s = Math.sin(ANG);
    return [tx + dx * c - dy * s, ty + dx * s + dy * c];
  };
  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.translate(tx, ty); ctx.rotate(ANG); ctx.scale(scale, scale); ctx.translate(-W / 2, -H / 2);
    const d = dot / scale, h = d / 2;
    ctx.fillStyle = WARM;
    for (let i = 0; i < TOTAL; i++) if (!(shown[i] && empty[i])) ctx.fillRect(pts[i * 2] - h, pts[i * 2 + 1] - h, d, d);
    ctx.fillStyle = DIM;
    for (let i = 0; i < TOTAL; i++) if (shown[i] && empty[i]) ctx.fillRect(pts[i * 2] - h, pts[i * 2 + 1] - h, d, d);
    if (last >= 0) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const [sx, sy] = toScreen(pts[last * 2], pts[last * 2 + 1]);
      ctx.strokeStyle = HIT; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.stroke();
    }
  };
  const say = () => {
    if (all) { tally.innerHTML = `<b>10,034</b> of 29,001 homes are not anyone's main home: <b>34.6%</b>, about 1 in 3.`; return; }
    if (!knocks) { tally.innerHTML = 'Tap any home to knock. Lit = someone lives here. Dark = no one\'s main home.'; return; }
    const pct = Math.round((found / knocks) * 100);
    tally.innerHTML = `You knocked on <b>${knocks}</b> ${knocks === 1 ? 'door' : 'doors'}: <b>${found}</b> no one's main home (${pct}%). The real share: <b>34.6%</b>.`;
  };

  cv.addEventListener('click', (e) => {
    if (all) return;
    const r = cv.getBoundingClientRect();
    const px = e.clientX - r.left - tx, py = e.clientY - r.top - ty;
    const c = Math.cos(-ANG), s = Math.sin(-ANG);
    const gx = (px * c - py * s) / scale + W / 2, gy = (px * s + py * c) / scale + H / 2;
    let best = -1, bd = Infinity;
    for (let i = 0; i < TOTAL; i++) {
      if (shown[i]) continue;
      const dx = pts[i * 2] - gx, dy = pts[i * 2 + 1] - gy, dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; best = i; }
    }
    if (best < 0 || Math.sqrt(bd) * scale > 24) return;
    shown[best] = 1; last = best; knocks++; if (empty[best]) found++;
    draw(); say();
    if (knocks === 10 && window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'try-barcelona-10-knocks', title: 'Barcelona: 10 knocks', event: true });
  });

  showBtn.addEventListener('click', () => {
    all = true; last = -1; showBtn.disabled = true; say();
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'try-barcelona-show-all', title: 'Barcelona: show all', event: true });
    if (reduce) { shown.fill(1); draw(); return; }
    const t0 = performance.now(), dur = 1400;
    let done = 0;
    const step = (t) => {
      const target = Math.min(TOTAL, Math.round(TOTAL * Math.min(1, (t - t0) / dur)));
      for (; done < target; done++) shown[order[done]] = 1;
      draw();
      if (done < TOTAL) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  resetBtn.addEventListener('click', () => {
    shown.fill(0); knocks = 0; found = 0; last = -1; all = false; showBtn.disabled = false; draw(); say();
  });

  new ResizeObserver(layout).observe(cv);
  say();
})();
