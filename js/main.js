(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !window.gsap || !window.ScrollTrigger;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (p, a, b) => clamp((p - a) / (b - a));          // progress inside a sub-range
  const soft = t => t * t * (3 - 2 * t);
  if (!calm) { root.classList.add('motion'); gsap.registerPlugin(ScrollTrigger); gsap.ticker.lagSmoothing(0); ScrollTrigger.config({ ignoreMobileResize: true }); }
  else root.classList.remove('gated');

  /* ---------------------------------------------------------------- language */
  const T = window.TROJA_TEXT;
  const nodes = { 'data-i18n': 'textContent', 'data-i18n-alt': 'alt', 'data-i18n-aria': 'aria-label' };
  for (const [attr, prop] of Object.entries(nodes)) $$(`[${attr}]`).forEach(el => {
    const k = el.getAttribute(attr);
    if (!(k in T.sq)) T.sq[k] = prop === 'textContent' ? el.textContent : el.getAttribute(prop);
  });
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const asked = new URLSearchParams(location.search).get('lang');
  let lang = [asked, store.get('troja-lang')].find(l => l === 'sq' || l === 'en') || ((navigator.languages || []).some(l => /^sq/i.test(l)) ? 'sq' : 'en');
  const t = (k, v = {}) => (T[lang][k] ?? T.sq[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);

  function setLang(l) {
    lang = l; store.set('troja-lang', l); root.lang = l;
    for (const [attr, prop] of Object.entries(nodes)) $$(`[${attr}]`).forEach(el => {
      const v = t(el.getAttribute(attr));
      prop === 'textContent' ? el.textContent = v : el.setAttribute(prop, v);
    });
    const b = $('#lang'); b.textContent = l === 'sq' ? 'EN' : 'SQ'; b.setAttribute('aria-label', t('lang.switch'));
    splitSay(); drawLetter(); layoutPointers(); measureHero(); drawHero(heroP);
    if (!calm) ScrollTrigger.refresh();
  }

  // the words leave, change and return from top to bottom; the reader keeps their place
  let switching = false;
  async function switchLang(l) {
    if (calm || !document.body.animate) return setLang(l);
    if (switching) return; switching = true;
    const seen = $$('[data-i18n], #letter, #call, #lang, #dishLines').map(el => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width && r.bottom > 0 && r.top < innerHeight);
    const btn = el => el.classList.contains('btn'), late = r => clamp(r.top / innerHeight) * 140;
    const off = seen.map(({ el, r }) => el.animate(btn(el) ? { color: 'transparent' } : { opacity: 0, translate: '0 -8px' }, { duration: 230, delay: late(r) * .5, easing: 'ease-in', fill: 'forwards' }));
    await Promise.all(off.map(a => a.finished.catch(() => {})));
    const line = innerHeight * .4;
    const hold = seen.map(s => s.el).find(el => el.matches('main [data-i18n]') && !el.closest('.pin')) || $$('main > section').find(s => s.getBoundingClientRect().bottom > line) || document.body;
    const before = hold.getBoundingClientRect().top;
    setLang(l);
    const y = scrollY + hold.getBoundingClientRect().top - before;
    if (Math.abs(y - scrollY) > 1) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo({ top: y, behavior: 'instant' }); }
    off.forEach(a => a.cancel());
    seen.forEach(({ el, r }) => {
      const o = { duration: 620, delay: late(r), easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' };
      if (btn(el)) { el.animate([{ color: 'transparent' }, {}], o); el.animate([{ width: r.width + 'px' }, { width: el.getBoundingClientRect().width + 'px' }], { duration: 520, easing: o.easing }); }
      else el.animate([{ opacity: 0, translate: '0 12px' }, {}], o);
    });
    switching = false;
  }

  /* ------------------------------------------------------------------ header */
  const hdr = $('#hdr'), nav = $('#nav'), burger = $('#burger');
  let lastY = 0;
  function onScroll(y) {
    hdr.classList.toggle('solid', y > innerHeight * .9);
    if (Math.abs(y - lastY) > 6) { hdr.classList.toggle('away', y > lastY && y > innerHeight * .4); lastY = y; }
  }
  addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  function menu(open) {
    nav.classList.toggle('on', open); burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', t(open ? 'nav.close' : 'nav.open'));
    document.body.style.overflow = open ? 'hidden' : '';
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  burger.addEventListener('click', () => menu(!nav.classList.contains('on')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('on')) { menu(false); burger.focus(); } });
  $('#lang').addEventListener('click', () => switchLang(lang === 'sq' ? 'en' : 'sq'));

  /* ----------------------------------------------------------- smooth scroll */
  let lenis = null;
  if (!calm && window.Lenis && matchMedia('(pointer: fine)').matches) {
    lenis = new Lenis({ lerp: .11, wheelMultiplier: .95 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const to = $(a.getAttribute('href')); if (!to) return;
    e.preventDefault(); if (nav.classList.contains('on')) menu(false);
    if (a.dataset.book) pick(a.dataset.book);
    // on the booking section, land on the form rather than on the photograph above it
    const y = to.id === 'rezervo' ? $('#book-h').getBoundingClientRect().top + scrollY - innerHeight * .16 : to.getBoundingClientRect().top + scrollY;
    if (lenis) lenis.scrollTo(y, { duration: 1.6 }); else scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
    history.replaceState(null, '', a.getAttribute('href'));
    if (to.id === 'main') { to.tabIndex = -1; to.focus({ preventScroll: true }); }
  }));

  /* ------------------------------------------------------------ 1. the horse */
  const stage = $('#stage'), horseWrap = $('#horseWrap'), horse = $('#horse'), plate = $('#plate'),
        sign = $('#sign'), signG = $('#signG'), inside = $('#inside'), hero = $('#top .pin');
  const HEAD = [.488, .303];                 // the horse's head, as a fraction of the photograph
  const O = { x: 516, y: 115.5, rx: 69.5, ry: 72 };   // the hole in the O, in wordmark units
  const H = {}; let heroP = 0, mx = 0, my = 0;
  function measureHero() {
    const w = hero.clientWidth, h = calm ? innerHeight : hero.clientHeight, tall = w < h * .85;
    const sw = tall ? Math.max(h * 1.2, w * 1.6) : Math.max(w * 1.05, h * 1.504);
    Object.assign(H, { w, h, tall, sw, sh: sw * 958 / 1440 });
    H.left = tall ? w / 2 - sw * .49 : -(sw - w) * .55;
    H.top = tall ? -h * .01 : Math.min(0, Math.max(h - H.sh, -H.sh * .04));
    H.ww = tall ? w * .92 : Math.min(w * .8, sw * .8);
    root.classList.toggle('tall', tall);
    if (!tall) {
      // on short screens the word shrinks and rises until it sits between the menu and the headline
      const free = h - $('#heroCopy').offsetHeight - clamp(h * .055, 28, 64) - 20, head = 84;
      H.ww = Math.min(H.ww, Math.max((free - head) / .232, w * .34));
      const sit = H.top + H.sh * HEAD[1];
      if (sit + .1145 * H.ww > free) H.top = Math.max(h - H.sh, head + O.y / 1000 * H.ww - H.sh * HEAD[1]);
    }
    H.u = H.ww / 1000;
    H.ox = H.left + sw * HEAD[0]; H.oy = H.top + H.sh * HEAD[1];
    // keep the whole word on screen while the O stays on the horse
    H.ox = clamp(H.ox, O.x * H.u + w * .03, w * .97 - (1000 - O.x) * H.u);
    H.max = Math.hypot(w, h) / 2 / (O.rx * H.u) * 1.12;
    for (const el of [stage, horseWrap]) Object.assign(el.style, { width: sw + 'px', left: H.left + 'px', top: H.top + 'px' });
  }
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join()})`;
  function drawHero(p) {
    heroP = p;
    const z = soft(span(p, .02, .74)), s = Math.exp(z * Math.log(H.max)), calmMouse = 1 - span(p, 0, .12);
    const cx = lerp(H.ox, H.w / 2, soft(span(p, .02, .5))) + mx * 6 * calmMouse, cy = lerp(H.oy, H.h / 2, soft(span(p, .02, .5))) + my * 4 * calmMouse;
    signG.setAttribute('transform', `translate(${cx} ${cy}) scale(${H.u * s}) translate(${-O.x} ${-O.y})`);
    if (calm) return;
    sign.style.fill = mix([241, 237, 225], [14, 22, 19], span(p, .12, .42));
    sign.style.visibility = p > .8 ? 'hidden' : '';
    const rx = (O.rx + .8) * H.u * s, ry = (O.ry + .8) * H.u * s;
    inside.style.clipPath = p > .8 ? 'none' : `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)`;
    inside.style.opacity = span(p, .05, .22);
    inside.firstElementChild.style.transform = `scale(${lerp(1.28, 1, soft(span(p, .1, 1)))})`;
    const near = Math.pow(s, .5), far = Math.max(Math.pow(s, .3), cy / (H.oy - H.top));   // never let the photograph's top edge show
    stage.style.transform = `translate(${cx - H.ox - mx * 5 * calmMouse}px,${cy - H.oy}px) scale(${far})`;
    horseWrap.style.transform = `translate(${cx - H.ox + mx * 9 * calmMouse}px,${cy - H.oy + span(p, .12, .6) * H.h * .3}px) scale(${near})`;
    horseWrap.style.opacity = 1 - span(p, .19, .33);
    horseWrap.style.visibility = p > .34 ? 'hidden' : '';
    stage.style.visibility = p > .8 ? 'hidden' : '';
  }
  const shades = [$('#heroShade'), $('#heroSide')], heroCopy = $('#heroCopy'), insideCopy = $('#insideCopy');

  /* -------------------------------------------------------- 3. corridor walk */
  const corridor = $('#corridor'), door = $('#door'), roomDay = $('#roomDay'), walk = $('#dhomat .pin'), walkH = $('.walk-h'), walkShade = $('#walkShade');
  const VP = [.541, .465], DOOR = [.5145, .403, .567, .527];  // vanishing point and far doorway in the photograph
  const W = {};
  function measureWalk() {
    const w = walk.clientWidth, h = walk.clientHeight, iw = Math.max(w * 1.02, h * 1.5), ih = iw / 1.5;
    Object.assign(W, { w, h, iw, ih, x: clamp(w / 2 - VP[0] * iw, w - iw, 0), y: clamp(h * .47 - VP[1] * ih, h - ih, 0) });
    W.max = h / ((DOOR[3] - DOOR[1]) * ih) * 1.25;
    Object.assign(corridor.style, { width: iw + 'px', height: ih + 'px' });
  }
  function drawWalk(p) {
    const z = soft(span(p, 0, .8)), s = Math.exp(z * Math.log(W.max));
    const vx = lerp(W.x + VP[0] * W.iw, W.w / 2, z), vy = lerp(W.y + VP[1] * W.ih, W.h / 2, z);
    corridor.style.transform = `translate(${vx - VP[0] * W.iw * s}px,${vy - VP[1] * W.ih * s}px) scale(${s})`;
    const open = soft(span(p, .5, .84)), X = f => vx + (f - VP[0]) * W.iw * s, Y = f => vy + (f - VP[1]) * W.ih * s;
    const l = lerp(X(DOOR[0]), 0, open), r = lerp(W.w - X(DOOR[2]), 0, open), top = lerp(Y(DOOR[1]), 0, open), b = lerp(W.h - Y(DOOR[3]), 0, open);
    door.style.clipPath = `inset(${Math.max(0, top)}px ${Math.max(0, r)}px ${Math.max(0, b)}px ${Math.max(0, l)}px)`;
    door.style.opacity = span(p, .1, .34);
    roomDay.style.transform = `scale(${lerp(1.25, 1, soft(span(p, .2, 1)))})`;
    walkH.style.opacity = 1 - span(p, .26, .42); walkH.style.transform = `translateY(${-span(p, 0, .42) * 40}px)`;
    walkShade.style.opacity = 1 - span(p, .3, .6);
  }

  /* ---------------------------------------------------------------- 4. roof */
  const slats = $('#slats'); let strips = [];
  if (!calm) {
    const img = slats.firstElementChild, N = innerWidth < 760 ? 5 : 8;
    slats.textContent = '';
    for (let i = 0; i < N; i++) {
      const d = document.createElement('div'), c = img.cloneNode(); d.className = 'slat';
      if (i) { c.alt = ''; c.removeAttribute('data-i18n-alt'); c.setAttribute('aria-hidden', 'true'); }
      d.append(c); slats.append(d); strips.push(d);
    }
  }
  const lineDay = $('#lineDay'), lineDusk = $('#lineDusk');
  function drawRoof(p) {
    const n = strips.length;
    strips.forEach((d, i) => {
      const o = soft(span(p, .16 + (n - 1 - i) / n * .4, .46 + (n - 1 - i) / n * .4)), a = i / n * 100, b = (i + 1) / n * 100;
      // each panel folds back toward its left beam
      d.style.clipPath = `inset(0 ${100 - lerp(b + .06, a, o)}% 0 ${a}%)`;
      d.style.visibility = o >= 1 ? 'hidden' : '';
      d.firstElementChild.style.transform = `translateX(${-o * 2.2}%) scale(1.05)`;
      d.firstElementChild.style.filter = o > 0 ? `brightness(${1 - o * .45})` : '';
    });
    lineDay.style.opacity = 1 - span(p, .34, .46); lineDusk.style.opacity = span(p, .5, .64);
  }

  /* ------------------------------------------------- leader lines (dish, spring) */
  const dishStage = $('#dishStage'), dishImg = $('#dishImg'), dishLines = $('#dishLines'), NS = 'http://www.w3.org/2000/svg';
  const parts = $$('.parts li').map(li => {
    const g = document.createElementNS(NS, 'g'), l = document.createElementNS(NS, 'path'), c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', 4); c.style.fill = 'var(--act)'; c.style.stroke = 'none'; l.setAttribute('pathLength', 1); l.style.strokeDasharray = 1;
    g.append(l, c); dishLines.append(g);
    return { li, l, c, at: li.dataset.at.split(',').map(Number) };
  });
  const cliff = $('#cliff'), cliffPath = $('#cliff .pointer path'), cliffImg = $('#cliff img'); cliffPath.setAttribute('pathLength', 1); cliffPath.style.strokeDasharray = 1;
  function layoutPointers() {
    const s = dishStage.getBoundingClientRect(), narrow = innerWidth <= 760;
    const iw = dishImg.offsetWidth, ih = dishImg.offsetHeight, ix = dishImg.offsetLeft, iy = dishImg.offsetTop;
    parts.forEach(({ li, l, c, at }, i) => {
      const r = li.getBoundingClientRect(), x = ix + iw * at[0] / 100, y = iy + ih * at[1] / 100;
      const L = r.left - s.left, R = r.right - s.left, Tp = r.top - s.top, B = r.bottom - s.top;
      let a, b;
      if (narrow) { a = clamp(x, L + 6, R - 6); b = Tp > iy + ih / 2 ? Tp - 6 : B + 6; }
      else { a = i < 3 ? R + 12 : L - 12; b = Tp + Math.min(22, (B - Tp) / 2); }
      const el = narrow ? `M${a} ${b}V${lerp(b, y, .45)}L${x} ${y}` : `M${a} ${b}H${lerp(a, x, .34)}L${x} ${y}`;
      l.setAttribute('d', el); c.setAttribute('cx', x); c.setAttribute('cy', y);
    });
    // the spring: follow object-fit cover so the line always ends on the water
    const box = cliff.getBoundingClientRect(), cap = $('#cliffCap').getBoundingClientRect(), cw = box.width, ch = cliffImg.offsetHeight, k = Math.max(cw / 1440, ch / 688), ow = 1440 * k, oh = 688 * k;
    const px = (cw - ow) * .41 + ow * .4035, py = (ch - oh) * .7 + oh * .735;
    const x0 = clamp(px, cap.left - box.left + 24, cap.right - box.left - 24), y0 = cap.bottom - box.top;
    cliffPath.setAttribute('d', `M${x0} ${y0}V${lerp(y0, py, .5)}L${px} ${py}`);
    Object.assign($('#cliffDot').style, { left: px + 'px', top: py + 'px' });
  }

  /* --------------------------------------------------------- the spoken line */
  const say = $('#say');
  function splitSay() {
    if (calm) return;
    const words = say.textContent.trim().split(/\s+/); say.textContent = '';
    words.forEach((w, i) => { const e = document.createElement('span'); e.className = 'w'; e.textContent = w; say.append(i ? ' ' : '', e); });
    lightSay(sayP);
  }
  let sayP = 0;
  function lightSay(p) { sayP = p; const w = say.children, n = w.length; for (let i = 0; i < n; i++) w[i].style.setProperty('--o', lerp(.3, 1, clamp(p * (n + 6) - i, 0, 6) / 6).toFixed(3)); }

  /* ----------------------------------------------------------------- booking */
  const letter = $('#letter'), err = $('#err'), note = $('#note'), form = $('#bookForm');
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const val = { kind: 'room', from: day(1), to: day(2), date: day(0), time: '19:30', nroom: '2', ntable: '4', name: '' };
  const NUM = { room: ['+38348766200', '48\u00a0766\u00a0200'], table: ['+38348766100', '48\u00a0766\u00a0100'] };
  const shownTel = () => (lang === 'sq' ? '0' : '+383\u00a0') + NUM[val.kind][1];
  const key = f => f === 'n' ? 'n' + val.kind : f === 'from' && val.kind === 'table' ? 'date' : f;
  function field(f) {
    const k = key(f), el = document.createElement(f === 'n' ? 'select' : 'input'); el.id = 'f-' + f; el.dataset.f = f;
    el.setAttribute('aria-label', t(f === 'from' && val.kind === 'table' ? 'f.day' : 'f.' + f)); el.setAttribute('aria-describedby', 'err');
    if (f === 'n') for (let i = 1; i <= (val.kind === 'room' ? 8 : 30); i++) el.add(new Option(i, i));
    else if (f === 'name') { el.type = 'text'; el.autocomplete = 'name'; el.placeholder = t('f.nameph'); el.maxLength = 60; }
    else if (f === 'time') { el.type = 'time'; el.step = 900; }
    else { el.type = 'date'; el.min = day(f === 'to' ? 1 : 0); }
    el.value = val[k];
    el.addEventListener('input', () => {
      val[k] = el.value; el.removeAttribute('aria-invalid'); err.textContent = '';
      if (f === 'from' && val.kind === 'room' && val.from && val.to <= val.from) {
        const d = new Date(val.from + 'T12:00'); d.setDate(d.getDate() + 1); val.to = d.toISOString().slice(0, 10); $('#f-to').value = val.to;
      }
      links();
    });
    return el;
  }
  function drawLetter() {
    letter.textContent = '';
    t('letter.' + val.kind).split(/(\{\w+\})/).forEach(b => letter.append(/^\{/.test(b) ? field(b.slice(1, -1)) : b));
    err.textContent = ''; note.textContent = t('book.note'); links();
  }
  const say2 = d => d ? d.split('-').reverse().join('.') : '';
  const message = () => t('letter.' + val.kind, { from: say2(val[key('from')]), to: say2(val.to), time: val.time, n: val[key('n')], name: val.name.trim() });
  function links() {
    const [tel] = NUM[val.kind];
    $('#call').href = 'tel:' + tel; $('#call').textContent = shownTel();
    $('#sms').href = `sms:${tel}?&body=${encodeURIComponent(message())}`;
  }
  function check() {
    const bad = (f, m) => { err.textContent = t(m); const e = $('#f-' + f); e.setAttribute('aria-invalid', 'true'); e.focus(); return false; };
    const d = val[key('from')];
    if (!d) return bad('from', 'e.date'); if (d < day(0)) return bad('from', 'e.past');
    if (val.kind === 'room') { if (!val.to) return bad('to', 'e.date'); if (val.to <= val.from) return bad('to', 'e.order'); }
    else if (!val.time) return bad('time', 'e.time');
    if (!val.name.trim()) return bad('name', 'e.name');
    return true;
  }
  function pick(kind) { val.kind = kind; form.elements.kind.value = kind; drawLetter(); }
  form.addEventListener('change', e => { if (e.target.name === 'kind') pick(e.target.value); });
  form.addEventListener('submit', e => e.preventDefault());
  $('#sms').addEventListener('click', e => { if (!check()) e.preventDefault(); });
  $('#copy').addEventListener('click', async () => {
    if (!check()) return;
    const tel = shownTel();
    let ok = false;
    try { await navigator.clipboard.writeText(message()); ok = true; }
    catch {
      const a = document.createElement('textarea'); a.value = message(); a.className = 'vh'; form.append(a); a.select();
      try { ok = document.execCommand('copy'); } catch { /* blocked */ } a.remove(); $('#copy').focus();
    }
    note.textContent = t(ok ? 'copied' : 'copyfail', { tel });
  });

  /* ------------------------------------------------------------------ videos */
  const vids = $$('video');
  if (calm) vids.forEach(v => { v.controls = true; });
  else {
    const io = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => { if (isIntersecting && !v.dataset.held) v.play().catch(() => { v.controls = true; }); else v.pause(); }), { rootMargin: '15% 0px' });
    vids.forEach(v => {
      io.observe(v);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'vid-btn';
      b.innerHTML = '<svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1h3.5v14H3zM9.5 1H13v14H9.5z"/></svg><svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1l11 7-11 7z"/></svg>';
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('data-i18n-aria', 'vid.pause'); b.setAttribute('aria-label', t('vid.pause'));
      b.addEventListener('click', () => {
        const held = !v.dataset.held; if (held) { v.dataset.held = '1'; v.pause(); } else { delete v.dataset.held; v.play().catch(() => {}); }
        b.setAttribute('aria-pressed', held);
      });
      v.parentNode.classList.add('vid'); v.after(b);
    });
  }

  /* ------------------------------------------------------------------- start */
  measureHero(); drawHero(0);
  setLang(lang);
  document.fonts?.ready.then(() => { layoutPointers(); measureHero(); drawHero(heroP); });
  dishImg.addEventListener('load', layoutPointers); cliffImg.addEventListener('load', layoutPointers);
  addEventListener('resize', () => { measureHero(); drawHero(heroP); layoutPointers(); });
  if (calm) return;

  measureWalk(); drawWalk(0); drawRoof(0);
  addEventListener('resize', measureWalk);

  // the lights come on: three sconces, the window, then the sign, one letter after another
  const letters = [...signG.children];
  gsap.set([plate, horse], { filter: 'brightness(.16)' }); gsap.set(letters, { opacity: .06 }); gsap.set(heroCopy.children, { opacity: 0, y: 22 });
  const flick = { keyframes: { opacity: [0, .8, .25, 1], easeEach: 'none' }, duration: .42 };
  const intro = gsap.timeline({ paused: true })
    .to('.lamp-a', flick, .15).to('.lamp-b', flick, .42).to('.lamp-c', flick, .62).to('.lamp-d', { opacity: 1, duration: 1 }, .7)
    .to(horse, { filter: 'brightness(1)', duration: 1.5, ease: 'power2.out' }, .55)
    .to(plate, { filter: 'brightness(1)', duration: 1.8, ease: 'power2.out' }, .8)
    .to(letters, { keyframes: { opacity: [.06, .9, .3, 1], easeEach: 'none' }, duration: .4, stagger: .13 }, .85)
    .to(heroCopy.children, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: .09 }, .5)
    .set([plate, horse], { clearProps: 'filter' }).set('.lamp', { display: 'none' });
  const go = () => intro.play(), shut = () => root.classList.remove('gated');
  function openGate() {
    if (!root.classList.contains('gated')) return go();
    const tl = gsap.timeline({ onComplete: shut })
      .to('.g-mark', { fill: '#F1EDE1', stroke: '#F1EDE1', duration: .4 }, 0)
      .to('.g-seam', { scaleY: 1, duration: .55, ease: 'power3.inOut' }, .2)
      .to('.g-svg', { scale: 1.3, opacity: 0, duration: .5, ease: 'power2.in' }, .45)
      .to('.g-l', { xPercent: -101, duration: 1.3, ease: 'expo.inOut' }, .5)
      .to('.g-r', { xPercent: 101, duration: 1.3, ease: 'expo.inOut' }, .5)
      .to('.g-seam', { opacity: 0, duration: .35 }, .95)
      .fromTo(hero, { scale: 1.16 }, { scale: 1, duration: 2.4, ease: 'expo.out', clearProps: 'transform' }, .85)
      .add(go, .9);
    // nobody should have to wait for it
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, () => { tl.timeScale(3); intro.timeScale(2); }, { once: true, passive: true }));
  }
  Promise.race([Promise.all([plate, horse].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2500))]).then(() => new Promise(r => setTimeout(r, root.classList.contains('gated') ? Math.max(0, 1450 - performance.now()) : 0))).then(() => { if (scrollY > innerHeight * .3) { shut(); intro.progress(1); } else openGate(); });

  const scene = (el, draw) => ScrollTrigger.create({ trigger: el, start: 'top top', end: 'bottom bottom', onUpdate: s => draw(s.progress), onRefresh: s => draw(s.progress) });
  scene('#top', p => {
    drawHero(p);
    heroCopy.style.opacity = 1 - span(p, .03, .16); heroCopy.style.visibility = p > .16 ? 'hidden' : ''; shades.forEach(s => { s.style.opacity = 1 - span(p, .14, .5); });
    const c = soft(span(p, .8, .92)); insideCopy.style.opacity = c; insideCopy.style.visibility = c ? 'visible' : 'hidden'; insideCopy.style.transform = `translateY(${(1 - c) * 36}px)`;
  });

  gsap.fromTo('.cliff-img img', { yPercent: -5, scale: 1.12 }, { yPercent: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: cliff, start: 'top bottom', end: 'center center', scrub: true } });
  ScrollTrigger.create({ trigger: say, start: 'top 82%', end: 'bottom 45%', onUpdate: s => lightSay(s.progress), onRefresh: s => lightSay(s.progress) });
  gsap.fromTo(cliffPath, { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: cliff, start: 'center 78%', end: 'center 45%', scrub: true } });
  scene('#dhomat', drawWalk);
  scene('#veranda', drawRoof);

  gsap.fromTo(dishImg, { rotation: -9, scale: .9 }, { rotation: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: dishStage, start: 'top 95%', end: 'center 55%', scrub: true } });
  const dl = gsap.timeline({ scrollTrigger: { trigger: dishStage, start: innerWidth <= 760 ? 'top 45%' : 'center 62%', toggleActions: 'play none none reverse' } });
  gsap.set(parts.map(p => p.c), { scale: 0, transformOrigin: '50% 50%' });
  parts.forEach(({ li, l, c }, i) => dl.fromTo(li, { opacity: .001 }, { opacity: 1, duration: .5 }, i * .11).fromTo(l, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .8, ease: 'power3.inOut' }, i * .11).to(c, { scale: 1, duration: .35, ease: 'power3.out' }, i * .11 + .62));

  // doors: pictures are visible from the start and open to full width as they arrive
  $$('.open').forEach(f => gsap.fromTo(f, { clipPath: 'inset(0% 20% 0% 20%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: f, start: 'top 96%', end: 'top 34%', scrub: true } }));
  const drift = f => innerHeight * f.dataset.drift * (innerWidth < 760 ? .3 : innerWidth < 1100 ? .45 : 1);
  $$('[data-drift]').forEach(f => gsap.fromTo(f, { y: () => -drift(f) }, { y: () => drift(f), ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true } }));
  gsap.fromTo('.book-img img', { yPercent: -7, scale: 1.14 }, { yPercent: 5, scale: 1.14, ease: 'none', scrollTrigger: { trigger: '.book-img', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('#ftrSign > g > *', { opacity: .07 }, { keyframes: { opacity: [.07, .9, .3, 1], easeEach: 'none' }, duration: .5, stagger: .16, scrollTrigger: { trigger: '#ftrSign', start: 'top 92%', toggleActions: 'play none none reset' } });

  // the hour of the day
  $$('main > [data-tone], .ftr').forEach(sec => ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: s => { if (s.isActive) document.body.dataset.now = sec.dataset.tone; } }));

  if (matchMedia('(pointer: fine)').matches) {
    const m = { x: 0, y: 0 }, qx = gsap.quickTo(m, 'x', { duration: .9, ease: 'power3' }), qy = gsap.quickTo(m, 'y', { duration: .9, ease: 'power3' });
    addEventListener('pointermove', e => { if (heroP < .12) { qx(e.clientX / innerWidth * 2 - 1); qy(e.clientY / innerHeight * 2 - 1); } }, { passive: true });
    gsap.ticker.add(() => { if (heroP < .12 && (Math.abs(m.x - mx) > .002 || Math.abs(m.y - my) > .002)) { mx = m.x; my = m.y; drawHero(heroP); } });
  }
  addEventListener('load', () => ScrollTrigger.refresh());
})();
