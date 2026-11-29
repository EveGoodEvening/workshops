/* Minimal slide runtime. Loaded in <head>; slides may call Deck.on(id, {enter, step, leave}). */
(() => {
  const W = 1920, H = 1080;
  const hooks = {};
  const Deck = (window.Deck = {
    on(id, h) { hooks[id] = h; },
    go: (i, s) => go(i, s),
    next: () => next(),
    prev: () => prev(),
  });

  let stage, slides = [], cur = 0, step = 0, steps = [], chan = null, t0 = null;
  const qs = new URLSearchParams(location.search);
  const presenter = qs.has('presenter');

  /* Each .frag gets a step index: explicit data-f, else previous index + 1 (document order). */
  function indexFrags(slide) {
    let last = 0;
    const set = new Set();
    slide.querySelectorAll('.frag').forEach((el) => {
      const n = el.dataset.f != null ? +el.dataset.f : last + 1;
      el.dataset.f = n; last = n; set.add(n);
    });
    const extra = +(slide.dataset.steps || 0);      // steps driven purely by [data-step] CSS / hooks
    for (let i = 1; i <= extra; i++) set.add(i);
    return [...set].sort((a, b) => a - b);
  }

  function fit() {
    if (document.body.classList.contains('overview')) return;
    const vw = innerWidth * (presenter ? 0.54 : 1), vh = innerHeight * (presenter ? 0.5 : 1);
    const k = Math.min(vw / W, vh / H);
    stage.style.transform = presenter ? `scale(${k})` : `scale(${k}) translate(-50%, -50%)`;
  }

  function applyStep() {
    const s = slides[cur];
    const upto = step === 0 ? -Infinity : steps[step - 1];
    s.querySelectorAll('.frag').forEach((el) => el.classList.toggle('on', +el.dataset.f <= upto));
    s.dataset.step = step;
    hooks[s.id]?.step?.(s, step);
  }

  function go(i, st = 0, silent) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    const changed = i !== cur || !slides[cur].classList.contains('active');
    if (changed) {
      hooks[slides[cur].id]?.leave?.(slides[cur]);
      slides[cur].classList.remove('active');
      cur = i;
      slides[cur].classList.add('active');
      steps = indexFrags(slides[cur]);
    }
    if (qs.has('all')) st = 'end';
    step = st === 'end' ? steps.length : Math.max(0, Math.min(steps.length, st));
    if (changed) hooks[slides[cur].id]?.enter?.(slides[cur]);
    applyStep();
    chrome();
    const h = '#' + (slides[cur].id || cur + 1);
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
    if (!silent) chan?.postMessage({ cur, step });
    if (document.body.classList.contains('overview')) slides[cur].scrollIntoView({ block: 'nearest' });
  }
  const next = () => (step < steps.length ? go(cur, step + 1) : go(cur + 1, 0));
  const prev = () => (step > 0 ? go(cur, step - 1) : cur > 0 ? go(cur - 1, 'end') : null);

  /* rail = the talk's sections as a pipeline; fills as you advance */
  let secs = [];
  function buildRail() {
    const rail = document.getElementById('rail');
    let name = '';
    slides.forEach((s, i) => {
      if (s.dataset.sec) name = s.dataset.sec;
      s.dataset.secName = name;
      if (!secs.length || secs[secs.length - 1].name !== name) secs.push({ name, from: i, n: 0 });
      secs[secs.length - 1].n++;
    });
    secs.forEach((sec) => {
      const d = document.createElement('div');
      d.className = 'seg'; d.style.setProperty('--n', sec.n);
      d.innerHTML = `<i></i><span>${sec.name}</span>`;
      d.onclick = () => go(sec.from);
      rail.appendChild(d); sec.el = d;
    });
    const c = document.createElement('div'); c.className = 'count'; c.id = 'count'; rail.appendChild(c);
  }
  function chrome() {
    secs.forEach((sec) => {
      const inSec = cur >= sec.from && cur < sec.from + sec.n;
      sec.el.classList.toggle('cur', inSec);
      sec.el.classList.toggle('done', cur >= sec.from + sec.n);
      sec.el.style.setProperty('--p', inSec ? (cur - sec.from + 1) / sec.n : 0);
    });
    document.getElementById('count').textContent = `${cur + 1} / ${slides.length}`;
    document.body.classList.toggle('chrome-off', slides[cur].matches('.cover'));
    const n = slides[cur].querySelector(':scope > .notes');
    document.getElementById('notes-body').innerHTML =
      `<div class="meta">${cur + 1} / ${slides.length} · ${slides[cur].dataset.secName || ''}${steps.length ? ` · 步骤 ${step}/${steps.length}` : ''}</div>` +
      (n ? n.innerHTML : '<p>（本页无讲稿）</p>');
    const nx = slides[cur + 1];
    document.getElementById('next-title').textContent = nx ? '下一页：' + (nx.querySelector('h1,h2')?.textContent || '') : '最后一页';
  }

  function toggleOverview(on) {
    const b = document.body;
    b.classList.toggle('overview', on ?? !b.classList.contains('overview'));
    if (b.classList.contains('overview')) { stage.style.transform = ''; slides[cur].scrollIntoView({ block: 'center' }); }
    else { scrollTo(0, 0); fit(); }
  }

  function init() {
    stage = document.getElementById('stage');
    slides = [...stage.querySelectorAll(':scope > section.slide')];
    slides.forEach((s, i) => { if (!s.id) s.id = 's' + (i + 1); s.onclick = () => { if (document.body.classList.contains('overview')) { toggleOverview(false); go(i); } }; });
    buildRail();
    if (presenter) document.body.classList.add('presenter');
    try { chan = new BroadcastChannel('deepinfer-deck'); chan.onmessage = (e) => go(e.data.cur, e.data.step, true); } catch {}

    addEventListener('resize', fit);
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowDown' || k === ' ' || k === 'PageDown' || k === 'Enter') { next(); e.preventDefault(); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') { prev(); e.preventDefault(); }
      else if (k === 'Home') go(0);
      else if (k === 'End') go(slides.length - 1);
      else if (k === 'o' || k === 'O') toggleOverview();
      else if (k === 'Escape') { toggleOverview(false); document.body.classList.remove('help-on'); }
      else if (k === 'n' || k === 'N') document.body.classList.toggle('notes-on');
      else if (k === 'f' || k === 'F') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
      else if (k === 'p' || k === 'P') open(location.pathname + '?presenter' + location.hash, 'deck-presenter', 'width=1280,height=760');
      else if (k === '?' || k === 'h' || k === 'H') document.body.classList.toggle('help-on');
    });
    let tx = null;
    addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
    addEventListener('touchend', (e) => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); tx = null; });
    addEventListener('hashchange', fromHash);

    if (presenter) { t0 = performance.now(); setInterval(() => { const s = Math.floor((performance.now() - t0) / 1000); document.getElementById('clock').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 500); }
    fromHash(); fit();
  }
  function fromHash() {
    const h = decodeURIComponent(location.hash.slice(1));
    let i = slides.findIndex((s) => s.id === h);
    if (i < 0 && /^\d+$/.test(h)) i = +h - 1;
    go(i < 0 ? 0 : i, first && qs.has('step') ? +qs.get('step') : 0, true);
    first = false;
  }
  let first = true;
  document.addEventListener('DOMContentLoaded', init);
})();
