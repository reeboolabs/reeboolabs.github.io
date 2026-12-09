// Norrfold page: tiers, scroll, text motion, dialogs and the size picker.
// The 3D scene (scene.js) is imported on demand, after first paint.
const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
window.nfAlive = true;

const canvas = $('#scene');
const chapters = $$('.chapter');
const [hero, build, sizes, light, prices] = chapters;
const footer = $('.footer');
const panel = $('.panel');
const table = $('.pricetable');
const counterEl = $('[data-counter]');
const nameEl = $('[data-chapter-name]');
const clockEl = $('[data-clock]');
const replayButton = $('[data-replay]');
const scrollMark = $('[data-scrollmark]');
const navLinks = $$('.frame__nav ul a');
const radios = $$('input[name="model"]');
let tier = root.dataset.tier || 'static';
const forced = !!root.dataset.forced;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/* ---------- dialogs ---------- */
const priceDialog = $('#price');
const menuDialog = $('#menu');
const menuButton = $('.menu-toggle');
let opener = null;
function openDialog(d, from) {
  opener = from && from.offsetParent !== null ? from : menuButton;
  if (!d.open) d.showModal();
}
$$('dialog').forEach((d) => {
  d.addEventListener('click', (e) => {
    const r = d.getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (e.target.closest('a[data-close]')) opener = null;   // a link out of the sheet keeps the focus it moves to
    if (e.target.closest('[data-close]') || (e.target === d && outside)) d.close();
  });
});
menuButton.addEventListener('click', () => {
  openDialog(menuDialog, menuButton);
  menuButton.setAttribute('aria-expanded', 'true');
});
menuDialog.addEventListener('close', () => menuButton.setAttribute('aria-expanded', 'false'));
priceDialog.addEventListener('close', () => { if (opener && opener.offsetParent !== null) opener.focus(); });

// the price sheet: one model at a time, read from the price table, with a line plan drawn from its bays
const BAYS = { n17: [4, 2], n22: [5, 3], n30: [7, 5] };   // bays, glazed bays
const cardButtons = $$('[data-card]');
function drawPlan(key) {
  const [bays, glazed] = BAYS[key];
  const m = 40, w = bays * 1.2 * m, d = 3.6 * m, x = (420 - w) / 2, y = 34;
  const first = Math.floor((bays - glazed) / 2);
  let h = `<rect x="${x}" y="${y}" width="${w}" height="${d}" class="plan__wall"/>`;
  for (let i = 1; i < bays; i++) h += `<line x1="${x + i * 1.2 * m}" y1="${y}" x2="${x + i * 1.2 * m}" y2="${y + d}" class="plan__bay"/>`;
  h += `<line x1="${x + first * 1.2 * m + 3}" y1="${y + d}" x2="${x + (first + glazed) * 1.2 * m - 3}" y2="${y + d}" class="plan__glass"/>`;
  const per = { 4: 3, 5: 4, 7: 5 }[bays];   // ground screws in each of the two rows
  for (let r = 0; r < 2; r++) for (let i = 0; i < per; i++) h += `<circle cx="${x + 6 + (i * (w - 12)) / (per - 1)}" cy="${r ? y + d - 6 : y + 6}" r="2.6" class="plan__screw"/>`;
  h += `<line x1="${x}" y1="18" x2="${x + w}" y2="18" class="plan__dim"/><line x1="${x}" y1="13" x2="${x}" y2="23" class="plan__dim"/><line x1="${x + w}" y1="13" x2="${x + w}" y2="23" class="plan__dim"/>`;
  h += `<text x="${x + w / 2}" y="11" text-anchor="middle">${(bays * 1.2).toFixed(1)} m</text>`;
  h += `<line x1="${x + w + 16}" y1="${y}" x2="${x + w + 16}" y2="${y + d}" class="plan__dim"/><line x1="${x + w + 11}" y1="${y}" x2="${x + w + 21}" y2="${y}" class="plan__dim"/><line x1="${x + w + 11}" y1="${y + d}" x2="${x + w + 21}" y2="${y + d}" class="plan__dim"/>`;
  h += `<text x="${x + w + 24}" y="${y + d / 2 + 4}">3.6 m</text>`;
  h += `<text x="${x + (first + glazed / 2) * 1.2 * m}" y="${y + d + 18}" text-anchor="middle">Glazing, ${glazed} bays</text>`;
  $('.card__plan').innerHTML = h;
}
function showCard(key) {
  const row = $$('tbody tr', table)[['n17', 'n22', 'n30'].indexOf(key)];
  const cell = (label) => $(`[data-label="${label}"]`, row).textContent;
  const [bays, glazed] = BAYS[key];
  $('#price-title').textContent = key.toUpperCase() + ' price sheet';
  $('.card__plan').setAttribute('aria-label', `Plan of the ${key.toUpperCase()}: ${bays} bays of 1.2 m, ${glazed} of them glazed, ${cell('Ground screws')} ground screws.`);
  const rows = [['Footprint', cell('Footprint')], ['Area', cell('Area')], ['Bays', bays + ' × 1.2 m'], ['Glazed bays', String(glazed)], ['Large parts', cell('Large parts')], ['Ground screws', cell('Ground screws')], ['Raise time', cell('Raise time')]];
  $('.card__spec').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('.card__price strong').textContent = cell('Concept price');
  cardButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.card === key)));
  drawPlan(key);
}
cardButtons.forEach((b) => b.addEventListener('click', () => showCard(b.dataset.card)));

// "See the price sheet": a link to the price table in the HTML, a button that opens the sheet once script runs
$$('a[data-price]').forEach((a) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = a.className;
  b.textContent = a.textContent;
  b.setAttribute('aria-haspopup', 'dialog');
  if (a.hasAttribute('data-rise')) b.setAttribute('data-rise', '');
  a.replaceWith(b);
  b.addEventListener('click', () => {
    const fromMenu = menuDialog.open;
    if (fromMenu) menuDialog.close();
    showCard(($('input[name="model"]:checked') || { value: 'n22' }).value);
    openDialog(priceDialog, fromMenu ? menuButton : b);
    (cardButtons.find((c) => c.getAttribute('aria-pressed') === 'true') || cardButtons[0]).focus();
  });
});

/* ---------- chapter counter, phase, clock ---------- */
let chapterIndex = -1;
function setChapter(i) {
  if (i === chapterIndex) return;
  chapterIndex = i;
  counterEl.textContent = String(i + 1).padStart(2, '0');
  nameEl.textContent = chapters[i].dataset.name;
  navLinks.forEach((a) => {
    if (a.getAttribute('href') === '#' + chapters[i].id) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}
function setPhase(p) { if (root.dataset.phase !== p) root.dataset.phase = p; }

/* ---------- static tier: posters and text in normal flow ---------- */
let observer = null;
function initStatic() {
  tier = 'static';
  root.classList.remove('live', 'gl');
  root.dataset.tier = 'static';
  if (!('IntersectionObserver' in window)) return;
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const i = chapters.indexOf(e.target);
      setChapter(i < 0 ? chapters.length - 1 : i);
      setPhase(e.target.dataset.tone);
    }
  }, { rootMargin: '-50% 0px -50% 0px' });
  [...chapters, footer].forEach((c) => observer.observe(c));
}

/* ---------- live tiers ---------- */
const state = {
  raise: 0, explode: 0, bays: 1, day: 0, sunLift: 0, idle: 1,
  cam: { az: 29, el: 14, dist: 15, ty: 1.3, sx: 0, sy: 0 },
  pointer: { x: 0, y: 0 },
  p: { hero: 0, build: 0, sizes: 0, light: 0, end: 0 },
};
let lenis = null, scene = null, raiseEnd = 3.5, raiseTween = null, lenisTick = null;
let splits = [], blocks = {}, pins = [], leaders = null, leaderParts = [];
let heroShown = false, coverY = Infinity, barY = Infinity, footY = Infinity, wide = true, phone = false, u = 0;

const STOP = {
  start: { az: 5, el: 6, dist: 8.2 },     // close on the pack
  hero: { az: 30, el: 8, dist: 14.8 },
  build: { az: -60, el: 22, dist: 20 },
  sizes: { az: -20, el: 30, dist: 21 },
  light: { az: 20, el: 8, dist: 15 },
  dusk: { az: 30, el: 6, dist: 24 },
  end: { az: 22, el: 4.5, dist: 18 },     // the last frame: the lit cabin over the wordmark
};
const START_PLACE = { wide: [0, -0.07], tall: [0.07, -0.1] };
// where the cabin sits on screen at each stop (fractions of the screen; x to the right, y down)
const PLACE = {
  wide: { hero: [-0.012, -0.124], build: [0.14, 0.04], sizes: [-0.17, 0], light: [0.17, -0.07], dusk: [0.12, -0.06], end: [0.02, -0.17] },
  tall: { hero: [0, -0.11], build: [0, -0.205], sizes: [0, -0.185], light: [0, -0.11], dusk: [0, -0.11], end: [0, -0.14] },
};
const PATH = [[0, 'hero', 0], [1, 'build', 0], [3, 'build', 6], [4, 'sizes', 0], [5, 'sizes', 4], [6, 'light', 0], [8, 'light', 7], [9, 'dusk', 0], [10, 'end', 0]];
const DAY = [[0, 0], [0.68, 0.12], [0.8, 0.22], [0.92, 0.32], [3, 0.34], [4, 0.35], [6, 0.36], [7.5, 0.7], [7.62, 0.72], [7.86, 0.81], [8.1, 0.9], [8.5, 0.97], [9, 1]];
const MODEL_AT = { n17: 4.24, n22: 4.52, n30: 4.84 };
const SIZE_OF = { n17: 0, n22: 1, n30: 2 };
let model = 'n22', picked = null;

function track(keys, x) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  }
  return keys[keys.length - 1][1];
}
function camAt(x, out) {
  const place = wide ? PLACE.wide : PLACE.tall;
  let a = PATH[0], b = PATH[0], t = 0;
  for (let i = 1; i < PATH.length; i++) {
    if (x <= PATH[i][0] || i === PATH.length - 1) { a = PATH[i - 1]; b = PATH[i]; t = clamp01((x - a[0]) / (b[0] - a[0])); break; }
  }
  const moving = a[1] !== b[1];
  if (moving) t = inOut(t);
  const A = STOP[a[1]], B = STOP[b[1]], pa = place[a[1]], pb = place[b[1]];
  out.az = mix(A.az + a[2], B.az + b[2], t);
  out.el = mix(A.el, B.el, t);
  out.dist = mix(A.dist, B.dist, t);
  out.sx = mix(pa[0], pb[0], t);
  out.sy = mix(pa[1], pb[1], t);
  // on landscape screens narrower than 16:10 the cabin sits a little higher, clear of the text
  if (wide) {
    const shape = innerWidth / innerHeight;
    out.sy -= 0.05 * clamp01((1.6 - shape) / 0.3);
    if (a[1] === 'hero') out.dist += 1.9 * (1 - t);   // further back in the hero, so the roof stays clear of the nav row
    // on screens wider than 16:10 the exploded cabin has room to move right, clear of the heading
    out.sx += 0.035 * clamp01((shape - 1.6) / 0.18) * ((a[1] === 'build' ? 1 - t : 0) + (b[1] === 'build' ? t : 0));
  }
  return out;
}

function setModel(key, tween = true) {
  if (key === model) return;
  model = key;
  const r = radios.find((x) => x.value === key);
  if (r && !r.checked) r.checked = true;
  gsap.to(state, { bays: SIZE_OF[key], duration: tween ? 0.9 : 0, ease: 'expo.out', overwrite: 'auto' });
}

function setBlock(key, on, instant) {
  const b = blocks[key];
  if (!b || b.on === on) return;
  b.on = on;
  b.el.classList.toggle('is-on', on);
  gsap.killTweensOf([b.el, ...b.lines, ...b.rises]);
  if (on) {
    gsap.set(b.el, { opacity: 1 });
    if (b.lines.length) gsap.fromTo(b.lines, { yPercent: 110 }, { yPercent: 0, duration: instant ? 0 : 0.8, ease: 'expo.out', stagger: instant ? 0 : 0.06 });
    if (b.rises.length) gsap.fromTo(b.rises, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: instant ? 0 : 0.8, ease: 'expo.out', stagger: instant ? 0 : 0.06, delay: instant ? 0 : Math.min(b.lines.length, 4) * 0.06 });
  } else {
    gsap.to(b.el, { opacity: 0, duration: instant ? 0 : 0.25, ease: 'power2.inOut' });
  }
}
function stageOn(section, on) { $('.stage', section).classList.toggle('is-on', on); }

// One function turns scroll progress into everything the scene and the text need.
function derive() {
  const p = state.p;
  u = p.hero + 3 * p.build + 2 * p.sizes + 3 * p.light;

  // camera: the raise starts close on the pack, pulls back and turns 25 degrees in 2.6 s, then scroll takes over
  camAt(u + p.end, state.cam);
  const r = 1 - Math.pow(1 - clamp01(state.raise / 2.6), 3);
  let near = 0;
  if (u < 1 && r < 1) {
    const k = near = (1 - r) * (1 - clamp01(u * 4)), sp = wide ? START_PLACE.wide : START_PLACE.tall;
    state.cam.az += (STOP.start.az - STOP.hero.az) * k;
    state.cam.el += (STOP.start.el - STOP.hero.el) * k;
    state.cam.dist += (STOP.start.dist - state.cam.dist) * k;
    state.cam.sx += (sp[0] - state.cam.sx) * k;
    state.cam.sy += (sp[1] - state.cam.sy) * k;
  }
  state.sunLift = inOut(clamp01((state.raise - 2.6) / 0.8));
  state.day = track(DAY, u);

  // explode: opens early in the build chapter, holds, closes on the way to the sizes
  const pb = p.build;
  state.explode = Math.min(clamp01((pb - 0.02) / 0.31), 1 - clamp01((pb - 0.667) / 0.3));
  state.cam.ty = 1.3 - 0.5 * near + 1.45 * inOut(clamp01(state.explode / 0.5));   // the view follows the roof up at once, so the roof never climbs into the heading
  if (!wide) state.cam.sy += 0.03 * state.explode;

  // sizes: scroll walks through N17, N22 and N30, then leaves the N22 standing
  setModel(picked || (u < 4.1 ? 'n22' : u < 4.38 ? 'n17' : u < 4.66 ? 'n22' : u < 5.03 ? 'n30' : 'n22'));

  // phase, counter, clock
  setPhase(state.day >= 0.81 ? 'dusk' : state.day >= 0.22 ? 'day' : 'dawn');
  setChapter(u < 0.93 ? 0 : u < 3.9 ? 1 : u < 5.9 ? 2 : u < 8.5 ? 3 : 4);
  const minutes = Math.round(360 + 900 * state.day);
  const clock = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
  if (clockEl.textContent !== clock) clockEl.textContent = clock;

  // text: nothing is on screen while the ground colour is between two phases
  hero.style.setProperty('--fade', (1 - sstep(0.01, 0.11, p.hero)).toFixed(3));
  const partsOn = u >= 1.93 && u < 2.86;
  setBlock('build', u >= 0.985 && u < (phone ? 1.86 : 2.86));
  blocks.build.el.classList.toggle('is-off', !blocks.build.on);
  setBlock('parts', partsOn);
  stageOn(build, u >= 0.985 && u < 2.86);
  setBlock('sizes', u >= 3.985 && u < 4.97);
  stageOn(sizes, u >= 3.985 && u < 4.97);
  setBlock('light', u >= 5.985 && u < 7.5);
  for (let i = 0; i < 3; i++) setBlock('line' + i, u >= 6.35 + i * 0.4 && u < 7.5);
  stageOn(light, u >= 5.985 && u < 7.5);
  setBlock('prices', u >= 8.55);
  stageOn(prices, u >= 8.55);

  const inHero = u < 0.3;
  replayButton.hidden = !(inHero && scene && state.raise >= raiseEnd);
  if (!inHero) scrollMark.classList.remove('is-on');
  if (!heroShown && state.raise >= 0.7) showHero(false);
  // the second line of the headline is inked in as the roof lands
  root.classList.toggle('stands', state.raise >= 2.75 || u > 0.02);

  // chrome: the counter and the corner label leave when the price table arrives; a bar backs the header over the table
  const y = lenis ? lenis.scroll : scrollY;
  const off = y + innerHeight * 0.85 > coverY || (phone && u > 8.5);   // on phones the last heading scrolls through the counter's corner
  const chrome = off ? 'off' : y + innerHeight > barY ? 'meta' : '';   // the counter leaves first, as the last heading passes it
  if ((root.dataset.chrome || '') !== chrome) { if (chrome) root.dataset.chrome = chrome; else delete root.dataset.chrome; }
  const bar = y + 64 > barY && y + 64 < footY;
  if ((root.dataset.bar === '1') !== bar) { if (bar) root.dataset.bar = '1'; else delete root.dataset.bar; }
}

function showHero(instant) {
  heroShown = true;
  const side = $('.hero__side');
  const lines = blocks.hero ? blocks.hero.lines : [];
  gsap.set(side.children, { opacity: 1 });
  if (lines.length) gsap.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: instant ? 0 : 0.8, ease: 'expo.out', stagger: 0.06 });
  gsap.fromTo($$('.actions > *', side), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: instant ? 0 : 0.8, ease: 'expo.out', stagger: 0.06, delay: instant ? 0 : lines.length * 0.06 });
}

/* part labels: beside the parts on wide screens, numbered pins on phones */
const LABEL = { roof: [0.05, -0.09], cladding: [-0.04, 0.17], wall: [0.09, -0.06], glazing: [0.09, 0.1], floor: [0.1, 0.09], screws: [-0.07, 0.07] };
const pt = { x: 0, y: 0 };
function placeLabels() {
  if (!scene || u < 1.6 || u > 3.1) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const on = blocks.parts.on;
  $$('.parts li').forEach((li, i) => {
    scene.project(li.dataset.part, pt);
    if (phone) {
      pins[i].style.transform = `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`;
      pins[i].classList.toggle('is-on', on);
      return;
    }
    const [dx, dy] = LABEL[li.dataset.part];
    const lw = li.offsetWidth, edge = Math.max(20, w * 0.03);
    // the label keeps inside the frame; its leader line follows the part
    const lx = Math.min(Math.max(pt.x + dx * w, edge + (dx < 0 ? lw : 0)), w - edge - (dx < 0 ? 0 : lw));
    const ly = Math.min(Math.max(pt.y + dy * h, 110), h - 144);   // clear of the corner label
    li.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) translate(${dx < 0 ? '-100%' : '0'}, -50%)`;
    li.classList.toggle('is-on', on);
    const [line, dot] = leaderParts[i];
    line.setAttribute('x1', pt.x.toFixed(1)); line.setAttribute('y1', pt.y.toFixed(1));
    line.setAttribute('x2', lx.toFixed(1)); line.setAttribute('y2', ly.toFixed(1));
    dot.setAttribute('cx', pt.x.toFixed(1)); dot.setAttribute('cy', pt.y.toFixed(1));
    line.classList.toggle('is-on', on); dot.classList.toggle('is-on', on);
  });
}
function buildLabels() {
  const stage = $('.stage', build);
  const NS = 'http://www.w3.org/2000/svg';
  leaders = document.createElementNS(NS, 'svg');
  leaders.setAttribute('class', 'leaders');
  leaders.setAttribute('aria-hidden', 'true');
  $$('.parts li').forEach((li, i) => {
    const line = document.createElementNS(NS, 'line');
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '2.5');
    leaders.append(line, dot);
    leaderParts.push([line, dot]);
    const pin = document.createElement('span');
    pin.className = 'pin';
    pin.setAttribute('aria-hidden', 'true');
    pin.textContent = String(i + 1);
    stage.append(pin);
    pins.push(pin);
  });
  stage.append(leaders);
}

function measure() {
  wide = innerWidth / innerHeight >= 1;
  phone = innerWidth < 1024;
  coverY = panel.getBoundingClientRect().top + scrollY;
  footY = footer.getBoundingClientRect().top + scrollY;
  barY = $('.prices__text').getBoundingClientRect().top + scrollY;
  if (leaders) leaders.style.display = phone ? 'none' : '';
  pins.forEach((p) => { p.style.display = phone ? '' : 'none'; });
}

/* the raise */
function startRaise() {
  if (raiseTween) raiseTween.kill();
  state.raise = 0;
  root.dataset.raising = '1';
  scrollMark.classList.remove('is-on');
  raiseTween = gsap.to(state, { raise: raiseEnd, duration: raiseEnd, delay: 0.1, ease: 'none', onComplete: () => { delete root.dataset.raising; } });
  gsap.delayedCall(4, () => { if (u < 0.05) { scrollMark.hidden = false; requestAnimationFrame(() => scrollMark.classList.add('is-on')); } });
}
function hurry(e) {
  if (!raiseTween || !raiseTween.isActive() || state.raise < 0.12) return;
  if (e.target && e.target.closest && e.target.closest('[data-replay]')) return;
  raiseTween.timeScale(4);
}

/* speed test: average frame time over the first second of the raise */
const speed = { t: 0, n: 0, step: 0 };
function speedTest(dt) {
  if (forced || speed.step > 1 || !raiseTween || !raiseTween.isActive()) return;
  speed.t += dt; speed.n++;
  if (speed.t < 1000) return;
  const avg = speed.t / speed.n;
  speed.t = 0; speed.n = 0;
  if (speed.step === 0 && tier === 'full' && avg > 40) { speed.step = 1; tier = 'lite'; root.dataset.tier = 'lite'; scene.setLow(); }
  else if (avg > 50) { speed.step = 2; toStatic(true); }
  else speed.step = 2;
}

function frame(time, dt) {
  derive();
  if (!scene) return;
  const y = lenis ? lenis.scroll : scrollY;
  if (y >= coverY && y + innerHeight <= footY) return;   // the price panel covers the screen
  state.idle += ((lenis && Math.abs(lenis.velocity) > 0.2 ? 0 : 1) - state.idle) * 0.05;
  scene.render(state, Math.min(dt, 100) / 1000, time);
  placeLabels();
  speedTest(dt);
  if (tier === 'full' && u > 1.2) scene.loadBloom();
}

function goTo(target, duration) {
  const isChapter = target.classList.contains('chapter') && target !== hero;
  const y = target.id === 'top' || target === hero ? 0 : target.getBoundingClientRect().top + lenis.scroll + (isChapter ? 40 : 0);
  const far = Math.abs(y - lenis.scroll) / innerHeight;
  lenis.scrollTo(y, { duration: duration || Math.min(2, 1 + far * 0.12), easing: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)), force: true });
}

let keyboard = false;
function bootLive() {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });

  // text blocks: lines rise out of a mask
  const reg = (key, el) => {
    const b = { el, lines: [], rises: $$('[data-rise]', el), on: false, nodes: $$('[data-lines]', el).filter((n) => n.closest('[data-line]') === null || n === el) };
    if (el.matches('[data-lines]')) b.nodes = [el];
    blocks[key] = b;
    b.nodes.forEach((node) => {
      splits.push(SplitText.create(node, {
        type: 'lines', mask: 'lines', autoSplit: true,
        aria: /^H[1-6]$/.test(node.tagName) ? 'auto' : 'none',   // a label is only valid on headings; plain text is read as it stands
        onSplit(self) {
          b.lines = b.nodes.flatMap((n) => $$('.line', n));
          gsap.set(self.lines, { yPercent: key === 'hero' ? (heroShown ? 0 : 110) : b.on ? 0 : 110 });
        },
        linesClass: 'line',
      }));
    });
  };
  reg('hero', $('.hero__side .lead'));
  $$('[data-block]').forEach((el) => reg(el.dataset.block, el));
  $$('[data-line]').forEach((el, i) => reg('line' + i, el));
  gsap.set($$('[data-line]'), { opacity: 0 });
  buildLabels();

  lenis = new Lenis();
  lenis.on('scroll', ScrollTrigger.update);
  lenisTick = (t) => lenis.raf(t * 1000);
  gsap.ticker.add(lenisTick);
  gsap.ticker.lagSmoothing(0);

  // one scroll trigger per chapter; each only writes its progress into the state
  const chapter = (key, el) => gsap.to(state.p, { [key]: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: 0.5 } });
  chapter('hero', hero); chapter('build', build); chapter('sizes', sizes); chapter('light', light);
  gsap.to(state.p, { end: 1, ease: 'none', scrollTrigger: { trigger: footer, start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
  ScrollTrigger.addEventListener('refresh', measure);
  measure();
  gsap.ticker.add(frame);

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    state.pointer.x = (e.clientX / innerWidth) * 2 - 1;
    state.pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => addEventListener(type, hurry, { passive: true }));
  addEventListener('keydown', (e) => { if (e.key === 'Tab') keyboard = true; });
  addEventListener('pointerdown', () => { keyboard = false; });

  replayButton.addEventListener('click', () => { if (scene) startRaise(); });

  // in-page links: smooth travel, focus moves to the target
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !lenis) return;
    const target = document.getElementById(a.getAttribute('href').slice(1));
    if (!target) return;
    e.preventDefault();
    if (menuDialog.open) menuDialog.close();
    goTo(target);
    history.replaceState(null, '', '#' + target.id);
    if (target !== document.body) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
  });

  // a radio picked by tap or arrow key travels to that model's stretch of scroll
  radios.forEach((r) => r.addEventListener('change', () => {
    if (!lenis || !r.checked) return;
    picked = r.value;
    lenis.scrollTo(sizes.offsetTop + (MODEL_AT[r.value] - 4) * innerHeight, { duration: 0.9, easing: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)), force: true, onComplete: () => { picked = null; } });
  }));
  // keyboard focus that lands in a stage that is not on screen brings that stage in
  $('#main').addEventListener('focusin', (e) => {
    if (!lenis || !keyboard || !e.target.matches('a, button, input')) return;
    if (e.target.closest('.hero') && u > 0.15) lenis.scrollTo(0, { duration: 0.8, force: true });
    else if (e.target.closest('.sizes') && !(u >= 3.985 && u < 4.97)) lenis.scrollTo(sizes.offsetTop + (MODEL_AT[model] - 4) * innerHeight, { duration: 0.8, force: true });
  });

  // the scene itself, after first paint
  requestAnimationFrame(() => setTimeout(loadScene, 0));
}

async function loadScene() {
  let late = false;
  const timer = setTimeout(() => { late = true; toStatic(false); }, 8000);
  try {
    const mod = await import('./scene.js');
    if (late || tier === 'static') { clearTimeout(timer); return; }
    raiseEnd = mod.raiseEnd;
    const made = mod.createScene({ canvas, lite: tier === 'lite', onLost: () => toStatic(false) });
    if (!made) { clearTimeout(timer); toStatic(false); return; }
    const past = scrollY > innerHeight * 0.5;
    if (past) state.raise = raiseEnd;
    derive();
    await made.prepare(state);                   // shaders build in the background
    clearTimeout(timer);
    if (late || tier === 'static') { made.dispose(); return; }
    made.render(state, 0, 0);
    requestAnimationFrame(() => {
      if (tier === 'static') { made.dispose(); return; }
      scene = made;
      if (forced) window.nfStats = () => (scene ? scene.stats() : null);   // read by the performance check
      root.classList.add('gl');
      if (past) showHero(true); else startRaise();
    });
  } catch (err) {
    clearTimeout(timer);
    toStatic(false);
  }
}

function toStatic(fade) {
  if (tier === 'static') return;
  tier = 'static';
  const finish = () => {
    const at = chapterIndex;
    if (lenisTick) gsap.ticker.remove(lenisTick);
    gsap.ticker.remove(frame);
    if (raiseTween) raiseTween.kill();
    ScrollTrigger.getAll().forEach((t) => t.kill());
    gsap.killTweensOf(state);
    Object.values(blocks).forEach((b) => { gsap.killTweensOf([b.el, ...b.lines, ...b.rises]); gsap.set([b.el, ...b.rises], { clearProps: 'all' }); b.el.classList.remove('is-on', 'is-off'); });
    splits.forEach((s) => s.revert());
    gsap.set([...$$('.hero__side > *'), ...$$('.actions > *'), ...$$('[data-line]')], { clearProps: 'all' });
    hero.style.removeProperty('--fade');
    delete root.dataset.chrome; delete root.dataset.bar;
    $$('.stage').forEach((s) => s.classList.remove('is-on'));
    $$('.parts li').forEach((li) => { li.removeAttribute('style'); li.classList.remove('is-on'); });
    pins.forEach((p) => p.remove());
    if (leaders) leaders.remove();
    if (lenis) { lenis.destroy(); lenis = null; }
    if (scene) { scene.dispose(); scene = null; }
    delete root.dataset.raising;
    replayButton.hidden = true;
    scrollMark.hidden = true;
    clockEl.hidden = true;
    canvas.classList.remove('is-leaving');
    initStatic();
    if (at > 0) chapters[at].scrollIntoView();
  };
  if (fade) { canvas.classList.add('is-leaving'); setTimeout(finish, 500); } else finish();
}

/* ---------- start ---------- */
// The motion libraries are fetched only when the page is going to move: exact versions, each checked against its hash.
const CDN = 'https://cdn.jsdelivr.net/npm/';
const LIBS = [
  ['gsap@3.15.0/dist/gsap.min.js', 'sha384-XmJ9SoHtVOHoQUcKvFAzVXwdkKo1Ie3bhmSoIAkcdsHGaIrVJIkmozyq0FJeb/Ly'],
  ['gsap@3.15.0/dist/ScrollTrigger.min.js', 'sha384-wl5TeDVvOWt30Pbf8aSo2ZrzsOjddu3avOBvHe+p+OhJt9gP6w9YXmDkN5DK2/dF'],
  ['gsap@3.15.0/dist/SplitText.min.js', 'sha384-SWJ0lLVRoipvHh59xj0pL7uC7Ih51F+5smaFtrG+2nr+TlDZU5SYJHmxfolbeNTr'],
  ['lenis@1.3.26/dist/lenis.min.js', 'sha384-jqpi9VmOdhyLoLURgjCn7EpnG9BbnHW57ibIZoeaIU+erWDH3k8fQQg0xH2ySjnw'],
  ['lenis@1.3.26/dist/lenis.css', 'sha384-gvLq/iOMNnPchdosgVym5huSVkKipHCQaqSw2Eg0V52Mzmlf169ZOsXcNc2cNu8x'],
];
const library = ([path, integrity]) => new Promise((done, fail) => {
  const sheet = path.endsWith('.css');
  const el = document.createElement(sheet ? 'link' : 'script');
  el.integrity = integrity;
  el.crossOrigin = 'anonymous';
  el.onload = done;
  el.onerror = fail;
  if (sheet) { el.rel = 'stylesheet'; el.href = CDN + path; } else { el.async = false; el.src = CDN + path; }
  document.head.append(el);
});
if (tier === 'static') {
  initStatic();
} else {
  Promise.all(LIBS.map(library)).then(() => {
    if (tier === 'static' || root.dataset.tier === 'static') { initStatic(); return; }
    clockEl.hidden = false;
    bootLive();
  }, initStatic);
}
