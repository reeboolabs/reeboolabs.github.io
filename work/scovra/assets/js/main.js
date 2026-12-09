// Scovra: type engine, heat driver, colour field wiring, curtain, cursor, slider, box.
import { createField, COLORS } from './field.js';

const root = document.documentElement;
const { gsap, ScrollTrigger, SplitText, Lenis } = window;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const TAU = Math.PI * 2;

/* ---------- The heat scale: 0 to 350,000 SHU on a shifted log, 0..1 ---------- */
const LN = Math.log(701);
const toP = (v) => Math.log(1 + v / 500) / LN;
const toV = (p) => 500 * (Math.exp(p * LN) - 1);
const nice = (v) => { if (v < 100) return Math.round(v / 10) * 10; const m = 10 ** (Math.floor(Math.log10(v)) - 2); return Math.round(v / m) * m; };

/* ---------- Glyph metrics of Anybody (docs/tools/build-fonts.py) ----------
   Per glyph: [advance, left bearing, right bearing] at width 50, 100, 150 for weight 100,
   then the same for weight 900, in 1/1000 em. Advances are linear between these corners,
   so a letter can be placed with a transform and nothing has to reflow. */
const AV = [[0, 0], [.125, .14337], [.25, .23529], [.375, .41913], [.5, .51105], [.625, .60297], [.75, .73163], [.875, .87866], [1, 1]];
const G = {"A":[81,11,14,573,36,37,1066,60,60,380,5,5,787,27,26,1195,50,48],"B":[84,14,19,538,44,71,991,75,123,372,6,6,734,38,44,1097,70,81],"C":[92,15,18,550,36,74,1008,57,129,370,7,6,727,16,30,1084,26,55],"D":[81,14,15,520,44,56,958,75,97,370,6,6,728,38,25,1085,70,44],"E":[71,16,16,496,47,64,921,78,112,251,6,5,606,33,40,962,60,73],"F":[73,14,17,467,54,43,861,95,69,250,7,6,564,28,34,877,49,61],"G":[92,14,20,556,42,78,1021,71,136,372,6,6,753,23,52,1134,40,98],"H":[87,14,20,520,44,78,953,75,136,372,6,6,750,38,52,1128,70,98],"I":[50,17,22,200,79,110,349,141,197,187,6,6,350,59,64,513,112,121],"J":[94,14,20,501,40,90,909,65,161,368,7,6,728,25,48,1087,44,90],"K":[94,14,13,455,44,43,816,75,73,383,6,4,704,38,8,1025,70,12],"L":[70,14,8,434,44,54,799,75,101,254,6,7,553,38,31,853,70,56],"M":[142,14,20,648,44,78,1155,75,136,604,6,6,1006,38,52,1408,70,97],"N":[106,14,20,558,44,78,1009,75,136,480,6,6,869,38,52,1258,70,98],"O":[88,14,15,587,42,56,1087,71,97,368,6,6,749,23,24,1130,40,43],"P":[85,14,19,485,44,60,885,75,100,372,6,6,702,38,25,1033,70,44],"Q":[106,14,15,596,42,62,1087,71,97,368,6,6,749,23,24,1130,40,43],"R":[86,14,16,494,44,60,902,75,100,376,6,0,724,38,25,1074,70,50],"S":[88,12,17,517,35,62,946,58,108,375,6,6,737,27,38,1100,48,70],"T":[74,8,8,512,33,39,951,58,70,310,6,6,690,34,35,1069,63,64],"U":[95,16,20,565,60,80,1035,103,140,372,7,6,754,36,42,1137,66,79],"V":[87,6,9,527,30,48,967,54,87,386,6,5,751,23,26,1116,41,46],"W":[163,14,18,769,40,54,1375,65,88,609,5,3,1110,16,22,1610,27,39],"X":[95,8,13,524,27,52,954,46,91,404,2,2,753,1,1,1102,0,0],"Y":[80,7,9,530,34,50,981,60,90,398,2,0,770,2,0,1143,2,-2],"Z":[74,14,20,496,38,59,917,63,99,254,7,6,626,28,42,998,50,77],"0":[81,12,17,412,40,48,742,69,79,372,6,4,672,26,37,971,46,70],"1":[73,12,17,382,42,49,690,71,81,328,6,6,634,28,26,941,44,45],"2":[81,12,17,412,38,44,742,62,71,372,6,7,688,34,38,1005,62,68],"3":[79,12,17,442,47,54,806,82,92,366,6,6,684,30,32,1001,53,57],"4":[88,12,17,426,25,45,763,38,73,402,6,6,678,21,25,955,36,44],"5":[81,12,17,414,36,48,747,61,79,366,6,6,678,26,38,989,45,70],"6":[80,12,17,419,41,48,758,70,80,366,6,6,684,24,38,1003,43,70],"7":[79,11,13,392,34,28,704,56,44,322,7,5,612,10,10,903,13,15],"8":[77,12,17,416,34,42,754,56,66,366,6,6,675,32,34,984,59,63],"9":[80,12,17,406,35,41,731,58,65,366,6,6,687,34,30,1009,63,54]," ":[56,0,0,240,0,0,425,0,0,100,0,0,262,0,0,425,0,0],".":[81,32,38,124,49,64,167,66,90,190,6,10,280,30,39,371,54,68],",":[82,12,17,174,24,66,267,35,114,206,6,20,350,20,82,494,33,143]};
const wn = (g) => { const u = (g - 100) / 800; for (let i = 1; i < AV.length; i++) if (u <= AV[i][0]) { const [a, b] = AV[i - 1], [c, d] = AV[i]; return b + (d - b) * (u - a) / (c - a); } return 1; };
// k: 0 advance, 1 left bearing, 2 right bearing. Result in em.
const metric = (ch, wd, wg, k = 0) => {
  const g = G[ch] || G.O, t = wn(wg);
  const at = (i) => g[i * 3 + k] + (g[(i + 3) * 3 + k] - g[i * 3 + k]) * t;
  return (wd <= 100 ? at(0) + (at(1) - at(0)) * (wd - 50) / 50 : at(1) + (at(2) - at(1)) * (wd - 100) / 50) / 1000;
};

const CAP = .6775;   // cap top to baseline, em (line-height .8 with the font's overridden ascent)
const GAP = .0625;   // space between stacked rows, em of the lower row

/* A display word: letters split once, then placed by transform from the metrics. */
class Word {
  constructor(el) {
    this.el = el;
    this.g = +el.dataset.g || 900;
    this.track = el.dataset.track ? +el.dataset.track : -.02;
    this.tab = 'tab' in el.dataset;
    this.join = 'join' in el.dataset;
    this.rowEls = $$('.k__row', el);
    this.src = this.rowEls.map((r) => r.textContent.trim().toUpperCase());
    SplitText.create(this.rowEls, { type: 'chars', charsClass: 'ch', aria: 'none' });
    this.rows = this.rowEls.map((r, ri) => {
      const els = $$('.ch', r);
      let k = 0;
      const chars = [...this.src[ri]].map((c) => (c === ' ' ? { c, el: null } : { c, el: els[k++] }));
      // a space stays a space in the text, so the words on screen still match the link's name
      r.replaceChildren(...chars.map((o) => o.el || ' '));
      els.forEach((e) => { e.style.position = 'absolute'; e.style.display = 'block'; });
      return chars.map((o) => Object.assign(o, { w: 100, g: this.g, sw: 0, sg: 0 }));
    });
    [...el.childNodes].forEach((n) => n.nodeType === 3 && n.remove());
    el.classList.add('is-split');
    this.build(true);
  }
  // single: all rows on one line (joined by a space when data-join is set)
  build(single) {
    this.single = single;
    const rows = single ? [this.rows.reduce((a, r, i) => a.concat(i && this.join ? [this.space || (this.space = { c: ' ', el: null, w: 100, g: this.g })] : [], r), [])] : this.rows;
    this.lines = rows.map((chars) => ({ chars, pool: chars, xt: 0, f: 0, y: 0 }));
  }
  measure() {
    const cs = getComputedStyle(this.el);
    this.f = parseFloat(cs.fontSize);
    this.px = parseFloat(cs.paddingLeft);
    this.py = parseFloat(cs.paddingTop);
    this.L = this.el.clientWidth - this.px - parseFloat(cs.paddingRight);
    this.lines.forEach((l) => (l.f = this.f));
    this.stack();
  }
  // row offsets and the fixed height of the box
  stack() {
    let y = 0;
    this.lines.forEach((l, i) => { if (i) y += GAP * l.f; l.y = y; y += CAP * l.f; });
    this.el.style.setProperty('--kh', y + 'px');
  }
  size(i, f) {
    this.lines[i].f = f;
    (this.single ? this.el : this.rowEls[i]).style.fontSize = f + 'px';
  }
  a(c, k = 0, w = c.w, g = c.g) {
    if (this.tab && c.c >= '0' && c.c <= '9') {
      const cell = metric('0', w, g);
      return k ? metric(c.c, w, g, k) + (cell - metric(c.c, w, g)) / 2 : cell;
    }
    return metric(c.c, w, g, k);
  }
  // tracking at a given width: the tight setting eases off as letters get narrow, so the
  // narrowest cut (side bearings of 6/1000 em) never lets two letters touch
  T(w) { return this.track < 0 ? this.track * clamp((w - 50) / 25, 0, 1) : this.track; }
  // width of a line in em; w and g override the letters' own values when given
  wid(line, w, g) {
    const cs = line.chars, n = cs.length;
    if (!n) return 0;
    let s = 0;
    for (let i = 0; i < n; i++) s += this.a(cs[i], 0, w, g) + (i ? this.T(w ?? (cs[i - 1].w + cs[i].w) / 2) : 0);
    return s + line.xt * (n - 1) - this.a(cs[0], 1, w, g) - this.a(cs[n - 1], 2, w, g);
  }
  // one width for the whole line so it is exactly em wide
  fit(line, em, g) {
    if (this.wid(line, 150, g) <= em) return 150;
    if (this.wid(line, 50, g) >= em) return 50;
    let lo = 50, hi = 150;
    for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; this.wid(line, m, g) > em ? (hi = m) : (lo = m); }
    return (lo + hi) / 2;
  }
  layout() {
    for (const line of this.lines) {
      // line.s: the letters are drawn s times larger, standing on the same baseline (the hero word)
      const cs = line.chars, s = line.s || 1, f = line.f * s, y = this.py + line.y + CAP * line.f * (1 - s);
      if (!cs.length) continue;
      const sc = s === 1 ? '' : ` scale(${s.toFixed(4)})`;
      let x = this.px - this.a(cs[0], 1) * f;
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i], adv = this.a(c);
        c.x = x;
        if (c.el) {
          const off = this.tab ? (adv - metric(c.c, c.w, c.g)) / 2 * f : 0;
          c.el.style.transform = `translate(${(x + off).toFixed(2)}px,${y.toFixed(2)}px)${sc}`;
          const w = Math.round(c.w * 10) / 10, g = Math.round(c.g);
          if (w !== c.sw) c.el.style.setProperty('--w', (c.sw = w));
          if (g !== c.sg) c.el.style.setProperty('--g', (c.sg = g));
        }
        x += (adv + (cs[i + 1] ? this.T((c.w + cs[i + 1].w) / 2) : 0) + line.xt) * f;
        if (line.gap && i === line.gapAt - 1) x += line.gap;   // room left inside the word (the hero bottle)
      }
    }
  }
  // numbers: show a new string in the pooled letters of line 0
  text(str) {
    const line = this.lines[0];
    line.pool.forEach((c, i) => {
      const ch = str[i] || '';
      if (c.c !== ch) { c.c = ch; c.el.textContent = ch; c.el.style.visibility = ch ? '' : 'hidden'; }
    });
    line.chars = line.pool.slice(0, str.length);
  }
}

function boot() {
  window.scovra = true;
  const RM = root.classList.contains('rm');
  const INTRO = root.classList.contains('pre');
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const phone = matchMedia('(max-width: 719px)');
  const tall = matchMedia('(max-width: 899px) and (orientation: portrait)');
  gsap.registerPlugin(ScrollTrigger, SplitText);
  history.scrollRestoration = 'manual';

  /* ---------- Sections ---------- */
  const secs = $$('.sec').map((el) => ({ el, id: el.id, field: el.dataset.field, old: null, level: 1, tween: null, shu: +el.dataset.shu || 0, top: 0, h: 0, vis: false, live: null }));
  const byId = Object.fromEntries(secs.map((s) => [s.id, s]));
  const hero = byId.top;
  let megas = [], rows = [];
  const measureSecs = () => {
    secs.forEach((s) => { const r = s.el.getBoundingClientRect(); const c = getComputedStyle(s.el); s.top = r.top + window.scrollY; s.h = r.height; s.pt = parseFloat(c.paddingTop); s.pb = parseFloat(c.paddingBottom); });
    megas.forEach((m) => { const r = m.word.el.getBoundingClientRect(); m.left = r.left + m.word.px; m.top = r.top + window.scrollY + m.word.py; });
    rows.forEach((r) => { const q = r.a.getBoundingClientRect(); r.mid = q.top + window.scrollY + q.height / 2; });
  };

  /* ---------- Smooth scroll, only when motion is allowed ---------- */
  let lenis = null;
  if (!RM && Lenis) {
    lenis = new Lenis({ autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Colour field ---------- */
  let field = null;
  const dropField = () => { field = null; root.classList.remove('gl'); };
  if (root.classList.contains('gl')) {
    field = createField($('.field'), dropField);
    if (!field) dropField();
  }

  const INK = { char: 'milk', chili: 'milk', flame: 'char', milk: 'char' };
  const lum = (c) => { const f = (v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(COLORS[a]), y = lum(COLORS[b]); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  // A section changes field: the new colour boils up through it. The ink switches at the
  // moment that keeps the text readable on both colours.
  const boil = (sec, to, dur) => {
    if (sec.tween) sec.tween.progress(1);
    const from = sec.field;
    if (from === to) return;
    if (!field) { sec.field = to; sec.el.dataset.field = to; return; }
    const when = ratio(INK[to], from) >= 3 ? 0 : ratio(INK[from], to) >= 3 ? 1 : .5;
    let inked = false;
    const ink = () => { if (!inked) { inked = true; sec.el.dataset.field = to; } };
    sec.old = from; sec.field = to; sec.level = 0;
    if (!when) ink();
    sec.tween = gsap.to(sec, { level: 1, duration: dur, ease: 'power2.inOut', onUpdate() { if (sec.level >= when && when < 1) ink(); }, onComplete() { ink(); sec.old = null; sec.tween = null; } });
  };

  /* ---------- Mega word: idle thermal wave, pointer swell, total width kept ---------- */
  megas = $$('.mega__word').map((el) => {
    const word = new Word(el), sec = byId[el.closest('.sec').id];
    const m = { word, sec, idle: 0, on: !RM, ptr: { x: -1e4, y: -1e4, s: 0, to: 0 }, phase: 0, chars: [], s: 1 };
    // the word drawn s times larger: its letters get narrower so the line still runs edge to edge
    m.scale = (s) => {
      m.s = s;
      word.lines.forEach((line) => {
        line.s = s;
        line.em = line.em0 / s;
        line.R = word.fit(line, line.em);
        line.chars.forEach((c) => (c.R = line.R));
        // letter centres at rest, for the pointer
        let x = -word.a(line.chars[0], 1, line.R);
        line.chars.forEach((c, i) => { const adv = word.a(c, 0, line.R); c.cx = (x + adv / 2) * line.f * s + (line.gap && i >= line.gapAt ? line.gap : 0); x += adv + word.T(line.R); });
        line.cy = line.y + CAP * line.f * (1 - s / 2);
        line.sx = word.L / line.chars.length * .8;
        line.sy = CAP * line.f * s * .9;
      });
    };
    m.setup = () => {
      word.build(!tall.matches);
      word.measure();
      m.chars = word.lines.flatMap((l) => l.chars);
      word.lines.forEach((line, li) => {
        line.em0 = (word.L - (m.room && !li ? m.room(line.f) : 0)) / line.f;
        // the swell overshoots by 3 percent, but never past the edge of the screen
        line.over = word.fit(line, line.em0 * (1 + Math.min(.03, word.px / word.L)));
        line.chars.forEach((c) => (c.over = line.over));
      });
      m.limit && m.limit();
      m.scale(m.plan && !m.hold ? m.plan() : 1);
      if (!m.hold) m.chars.forEach((c) => (c.w = c.d = c.R));
      word.layout();
      m.after && m.after();
    };
    // give every letter the width it asks for, then shift all of them until the line is exactly full
    const settle = (line) => {
      let lo = -110, hi = 110;
      for (let i = 0; i < 14; i++) {
        const mu = (lo + hi) / 2;
        line.chars.forEach((c) => (c.w = clamp(c.d + mu, 50, 150)));
        word.wid(line) > line.em ? (hi = mu) : (lo = mu);
      }
    };
    m.tick = (t, dt, y) => {
      if (!m.on || m.hold) return;
      if (m.plan) { const s = m.s + (m.plan() - m.s) * (1 - Math.exp(-dt * 8)); if (Math.abs(s - m.s) > 2e-4) m.scale(s); }
      const k = 1 - Math.exp(-dt * 9), p = m.ptr;
      p.s += (p.to - p.s) * (1 - Math.exp(-dt * 6));
      const lx = p.x - m.left, ly = p.y + y - m.top;
      word.lines.forEach((line, r) => {
        line.chars.forEach((c, i) => {
          const dx = (c.cx - lx) / line.sx, dy = (line.cy - ly) / line.sy;
          const want = line.R + 12 * m.idle * Math.sin(TAU * t / 6 - i * .95 - r * 1.6 + m.phase) + 62 * p.s * Math.exp(-(dx * dx + dy * dy));
          c.d += (want - c.d) * k;
        });
        settle(line);
      });
      word.layout();
      m.after && m.after();
    };
    return m;
  });
  const megaHero = megas[0];
  // on tall screens the hero bottle is set like a fourth letter at the end of the first row
  const BOTTLE = 3.25;   // its height in cap heights (120 px wide on a 390 px phone)
  megaHero.room = (f) => {
    if (tall.matches) return f * (CAP * BOTTLE * .4 + .07);
    // on wide screens the bottle is a letter of its own: the word opens between V and R
    heroBottle.style.height = '';
    return heroBottle.clientHeight * .4 * .9;
  };
  let last = 0;
  /* The hero plays the scale: heat (0..1) sets how tall and narrow the word stands, from the
     tallest cut at 1,200 to the widest at 320,000. The line always runs edge to edge. */
  const P_LO = toP(1200), P_HI = toP(320000), REST = toP(9000);
  const heroCopy = $('.hero__copy'), heroHeats = $('.hero__heats'), heroSub = $('.mega__sub'), heroBottle = $('.hero__bottle');
  const bottleX = gsap.quickSetter(heroBottle, 'x', 'px'), subY = gsap.quickSetter(heroSub, 'y', 'px');
  megaHero.sMax = 1;
  megaHero.x0 = 0;
  megaHero.xMax = 1e5;
  megaHero.limit = () => {
    const w = megaHero.word, line = w.lines[0];
    megaHero.sMax = 1;
    line.gap = w.lines.length > 1 ? 0 : megaHero.room(line.f);
    line.gapAt = 4;
    if (w.lines.length > 1) return;
    // the tallest the word may stand: under the copy and the legend, and no narrower than the font goes
    const base = w.el.getBoundingClientRect().top + w.py + CAP * line.f;
    const floor = Math.max(heroCopy.getBoundingClientRect().bottom + 24, heroHeats.offsetParent ? heroHeats.getBoundingClientRect().bottom + heroSub.offsetHeight + 40 : 0);
    megaHero.sMax = clamp(Math.min((base - floor) / (CAP * line.f), line.em0 / w.wid(line, 50)), 1, 3);
  };
  megaHero.plan = () => 1 + (megaHero.sMax - 1) * (1 - clamp((heroHeat.p - P_LO) / (P_HI - P_LO), 0, 1));
  // the bottle keeps standing on the joint between V and R, the second line rides on top of the letters
  megaHero.after = () => {
    const w = megaHero.word, line = w.lines[0];
    if (w.lines.length > 1) { bottleX(0); subY(0); return; }
    bottleX(Math.min(megaHero.xMax, megaHero.x0 + line.chars[4].x - line.gap * .5 - heroBottle.clientHeight * .2));
    subY(-(megaHero.s - 1) * CAP * line.f);
  };
  let touchP = REST, touchUntil = 0;
  megas.forEach((m) => {
    const el = m.word.el;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { m.ptr.x = e.clientX; m.ptr.y = e.clientY; m.ptr.to = 1; } });
    el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') { m.ptr.x = e.clientX; m.ptr.y = e.clientY; m.ptr.to = 1; if (m === megaHero) { touchP = .08 + .92 * clamp(e.clientX / innerWidth, 0, 1); touchUntil = last + 4; } } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => el.addEventListener(n, (e) => { if (e.pointerType !== 'mouse') m.ptr.to = 0; }));
  });

  /* ---------- Names and titles that run edge to edge ---------- */
  const ease = (x) => x * x * (3 - 2 * x);
  const fits = $$('[data-fit]').map((el) => {
    const word = new Word(el), mode = el.dataset.fit || 'line', sec = el.closest('.sec');
    const f = { el, word, mode, sec, p: RM ? 1 : 0 };
    f.solve = () => {
      el.style.fontSize = '';
      word.rowEls.forEach((r) => (r.style.fontSize = ''));
      const rows = mode === 'stack' || (mode !== 'up' && phone.matches && word.rows.length > 1);
      word.build(!rows);
      if (mode === 'up') {
        // the vertical name runs from the frame at the bottom to the top padding
        const cs = getComputedStyle(sec), ce = getComputedStyle(el);
        el.style.setProperty('--len', sec.clientHeight - parseFloat(cs.paddingTop) - parseFloat(ce.bottom) - .12 * parseFloat(ce.fontSize) + 'px');
      }
      if (mode === 'stack') el.style.setProperty('--kh', '0px');
      word.measure();
      if (mode === 'stack') {
        // lockup: the short word large and wide, the long word half its size above it
        const [l1, l2] = word.lines, H = el.parentElement.clientHeight;
        const f2 = Math.min(word.L / word.wid(l2, 100), H / (CAP * 1.5 + GAP));
        word.size(0, f2 * .5);
        word.size(1, f2);
        word.stack();
        const kh = l2.y + CAP * f2, bottle = $('.sauce__bottle', el.parentElement);
        const bh = f2 * (.04 + CAP + GAP) + CAP * l1.f * .36;
        bottle.style.height = bh + 'px';
        bottle.style.bottom = 'auto';
        bottle.style.top = (H - kh) / 2 + kh + f2 * .04 - bh + 'px';
        f.bottle = bottle;
      }
      word.lines.forEach((line, i) => {
        line.xt = 0;
        let em = word.L / line.f;
        // the narrowest cut must fit at the heaviest weight the name will reach
        const g = mode === 'thin' ? word.g : undefined;
        if (word.wid(line, 50, g) > em) { word.size(i, word.L / word.wid(line, 50, g)); if (word.single) word.measure(); else word.stack(); em = word.L / line.f; }
        line.em = em;
        line.W = word.fit(line, em);
        line.XT = line.W >= 150 ? Math.max(0, (em - word.wid(line, 150)) / Math.max(1, line.chars.length - 1)) : 0;
      });
      if (f.bottle) {
        // the bottle stands where the stem of the E is: its arms reach out from behind the glass
        const l2 = word.lines[1], [r, e] = l2.chars;
        f.bottle.style.left = (word.a(r, 0, l2.W) - word.a(r, 1, l2.W) + word.T(l2.W) + l2.XT + word.a(e, 1, l2.W) + .124) * l2.f + 'px';
      }
      f.apply(f.p);
    };
    f.apply = (p) => {
      f.p = p;
      word.lines.forEach((line) => {
        const n = line.chars.length, S = .55;
        line.chars.forEach((c, i) => {
          const e = ease(clamp(p * (1 + S) - S * i / Math.max(1, n - 1), 0, 1));
          if (mode === 'thin') c.g = 100 + (word.g - 100) * e; else c.w = 50 + (line.W - 50) * e;
        });
        line.xt = 0;
        if (mode === 'thin') { const w = word.fit(line, line.em); line.chars.forEach((c) => (c.w = w)); }
        else line.xt = line.XT * ease(p);
      });
      word.layout();
    };
    return f;
  });

  /* ---------- Big numbers set in pooled letters ---------- */
  const bigs = $$('.bignum').map((el) => {
    const word = new Word(el), b = { el, word, max: 150, str: word.src[0], to: +el.dataset.to || 0 };
    b.solve = () => {
      word.build(true);
      word.measure();
      const line = word.lines[0], now = line.pool.map((c) => c.c).join('');
      word.text(b.str);
      line.em = word.L / line.f;
      b.max = word.fit(line, line.em);
      word.text(now);
    };
    b.set = (str, w) => { word.text(str); word.lines[0].chars.forEach((c) => (c.w = w)); word.layout(); };
    return b;
  });
  const bigWhite = bigs.find((b) => b.to), bigScale = bigs.find((b) => b.el.classList.contains('js-num'));

  /* ---------- Index rows ---------- */
  rows = $$('.row').map((a, i) => ({ a, i, word: new Word($('.k', a)), shu: +a.dataset.shu, bottle: a.dataset.bottle, max: 150, mid: 0 }));
  let rowOn = -1;
  const peek = $('.peek'), peekUse = $('use', peek), peekAt = { x: 0, y: 0, tx: 0, ty: 0, on: false };
  let peekH = 0, peekX = 0;
  const rowsSetup = () => rows.forEach((r) => {
    r.word.build(true);
    r.word.measure();
    const line = r.word.lines[0];
    r.max = r.word.fit(line, r.word.L / line.f, 800);
    line.chars.forEach((c) => { c.w = rowOn < 0 ? 100 : rowOn === r.i ? r.max : 62; c.g = rowOn === r.i ? 800 : 700; });
    r.word.layout();
    if (!r.i) peekX = r.word.el.getBoundingClientRect().right - r.word.px + 14;
  });
  const rowSet = (idx) => {
    if (idx === rowOn) return;
    rowOn = idx;
    rows.forEach((r) => {
      const on = r.i === idx, w = idx < 0 ? 100 : on ? r.max : 62, g = on ? 800 : 700, cs = r.word.lines[0].chars;
      if (RM) { cs.forEach((c) => { c.w = w; c.g = g; }); r.word.layout(); }
      else gsap.to(cs, { w, g, duration: .6, ease: 'expo.out', stagger: .018, overwrite: true, onUpdate: () => r.word.layout() });
    });
    byId.sauces.shu = idx < 0 ? 0 : rows[idx].shu;
    if (FINE && !RM) {
      if (idx >= 0) {
        peekUse.setAttribute('href', '#' + rows[idx].bottle);
        if (!peekAt.on) { peekAt.x = peekAt.tx; peekAt.y = peekAt.ty; }
        gsap.fromTo(peek, { scale: .7, rotation: -12 }, { scale: 1, rotation: -5, autoAlpha: 1, duration: .35, ease: 'expo.out', overwrite: true });
      } else gsap.to(peek, { autoAlpha: 0, scale: .85, duration: .15, overwrite: true });
      peekAt.on = idx >= 0;
    }
  };
  rows.forEach((r) => {
    if (FINE) {
      r.a.addEventListener('pointerenter', () => rowSet(r.i));
      r.a.addEventListener('pointerleave', () => rowSet(-1));
    }
    r.a.addEventListener('focus', () => rowSet(r.i));
    r.a.addEventListener('blur', () => rowSet(-1));
  });

  /* ---------- Heat numbers that tick up as their section arrives ---------- */
  const rise = (to, p) => (p >= 1 ? to : nice(to * p * p));
  const ticks = $$('.js-tick').map((el) => ({ el, to: +el.dataset.to, p: RM ? 1 : 0, shown: -1 }));
  const tickSet = (t, p) => { t.p = p; const v = rise(t.to, p); if (v !== t.shown) { t.shown = v; t.el.textContent = fmt(v); } };
  // the number keeps the width of its final figure, so the unit next to it never moves
  const tickSize = () => ticks.forEach((t) => { t.el.style.minWidth = ''; t.el.textContent = fmt(t.to); t.el.style.minWidth = Math.ceil(t.el.getBoundingClientRect().width) + 'px'; t.shown = -1; tickSet(t, t.p); });
  const whiteFit = fits.find((f) => f.sec.contains(bigWhite.el));
  const bigShow = (p) => bigWhite.set(fmt(rise(bigWhite.to, p)), bigWhite.max);

  /* ---------- Scroll-tied entries ---------- */
  if (!RM) {
    fits.forEach((f) => {
      const big = f.sec.contains(bigWhite.el) ? bigWhite : null;
      const drive = { p: 0 };
      const span = () => { // how far the name travels up the screen while it swells
        const r = f.el.getBoundingClientRect(), s = f.sec.getBoundingClientRect();
        return clamp(s.bottom - r.top - 8, 60, innerHeight * .55);
      };
      const st = f.mode === 'up'
        ? { trigger: f.sec, start: 'top 75%', end: 'top 12%' }
        : { trigger: f.el, start: () => 'top bottom-=' + Math.min(innerHeight * .06, span() * .2), end: () => 'top bottom-=' + span() };
      const show = () => {
        f.apply(drive.p);
        if (big) bigShow(drive.p);
      };
      // a refresh rewinds the tween without telling it, so the name is drawn again afterwards
      gsap.to(drive, { p: 1, ease: 'none', scrollTrigger: { ...st, scrub: .4, onRefresh: show }, onUpdate: show });
    });
    // a heat number counts while it comes into view itself, and is always done once its section has landed
    ticks.forEach((t) => {
      const sec = t.el.closest('.sec'), drive = { p: 0 };
      const at = (el) => el.getBoundingClientRect().top + window.scrollY;
      const seen = () => at(t.el) - innerHeight < at(sec);   // on screen when the section lands
      const from = () => { const a = at(t.el) - innerHeight * .92; return seen() ? Math.min(a, at(sec) - 60) : a; };
      const to = () => { const b = at(t.el) - innerHeight * .55; return seen() ? Math.min(b, at(sec)) : b; };
      const show = () => tickSet(t, drive.p);
      gsap.to(drive, { p: 1, ease: 'none', scrollTrigger: { start: from, end: to, scrub: .4, onRefresh: show }, onUpdate: show });
    });
  }

  /* ---------- The slider ---------- */
  const scale = byId.scale, input = $('#heat');
  const peppers = $$('.peppers tbody tr').map((tr) => ({ tr, name: tr.cells[0].textContent, min: +tr.dataset.min, max: +tr.dataset.max }));
  const sauces = rows.map((r) => ({ no: r.i + 1, name: r.a.dataset.curtain, shu: r.shu, pos: Math.round(toP(r.shu) * 1000) }));
  const ticksEl = $('.ticks');
  peppers.forEach((pp) => { const t = document.createElement('span'); t.className = 'tick'; t.style.setProperty('--p', toP(pp.min).toFixed(4)); t.textContent = pp.name; ticksEl.append(t); });
  sauces.forEach((s) => { const t = document.createElement('span'); t.className = 'tick tick--sauce' + (s.pos > 850 ? ' tick--end' : ''); t.style.setProperty('--p', (s.pos / 1000).toFixed(4)); t.textContent = 'No. ' + s.no; ticksEl.append(t); });
  const rangeEl = $('.js-range');
  let scaleV = 0;
  const scaleSet = () => {
    const pos = +input.value, hit = sauces.find((s) => Math.abs(s.pos - pos) <= 3);
    const v = hit ? hit.shu : pos >= 1000 ? 350000 : nice(toV(pos / 1000));
    scaleV = v;
    const pep = v === 0 ? peppers[0] : [...peppers].reverse().find((pp) => pp.min && v >= pp.min);
    const where = v === 0 ? 'Bell pepper' : pep ? pep.name + ' range' : 'Below poblano';
    rangeEl.textContent = where + (hit ? ', No. ' + hit.no + ' ' + hit.name : '');
    input.setAttribute('aria-valuetext', fmt(v) + ' SHU, ' + where.toLowerCase() + (hit ? ', No. ' + hit.no + ' ' + hit.name : ''));
    peppers.forEach((pp) => pp.tr.classList.toggle('is-on', pp === pep));
    bigScale.set(fmt(v), 50 + (bigScale.max - 50) * toP(v));
    scale.shu = v;
    boil(scale, v < 2500 ? 'char' : v < 25000 ? 'chili' : v < 100000 ? 'flame' : 'milk', .5);
  };
  input.addEventListener('input', scaleSet);
  // arrow keys move in steps of five, so one press always leaves a sauce's catch zone
  input.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (!d) return;
    e.preventDefault();
    input.value = +input.value + d;
    scaleSet();
  });

  /* ---------- The box (kept in memory only) ---------- */
  const lines = $$('.line').map((el) => ({ el, id: el.dataset.id, name: $('.line__name', el).textContent, price: +el.dataset.price, shu: +el.dataset.shu, n: 0, q: $('.js-q', el), sum: $('.js-sum', el) }));
  const slots = $$('.slot').map((el) => ({ el, id: el.dataset.id })), countEl = $('.js-count'), totalEl = $('.js-total'), statusEl = $('.js-status'), emptyEl = $('.box__empty'), listEl = $('.box__list'), boxLink = $('.frame__box');
  const boxDraw = (say) => {
    let n = 0, total = 0, hot = 0;
    lines.forEach((l) => { l.el.hidden = !l.n; l.q.textContent = l.n; l.sum.textContent = '€' + l.n * l.price; n += l.n; total += l.n * l.price; if (l.n) hot = Math.max(hot, l.shu); });
    slots.forEach((s) => {
      const on = lines.find((l) => l.id === s.id).n > 0;
      if (on === s.el.classList.contains('is-in')) return;
      s.el.classList.toggle('is-in', on);
      if (on && say && !RM) gsap.fromTo(s.el.firstElementChild, { yPercent: -22, rotation: -7 }, { yPercent: 0, rotation: 0, duration: .5, ease: 'expo.out', overwrite: true });
    });
    emptyEl.hidden = n > 0;
    listEl.hidden = !n;
    countEl.textContent = n;
    totalEl.textContent = '€' + total;
    byId.box.shu = hot;
    if (say) {
      statusEl.textContent = say + ' ' + (n ? n + (n === 1 ? ' bottle' : ' bottles') + ' in the box, €' + total + '.' : 'The box is empty.');
      if (!RM) { gsap.fromTo(countEl, { '--cw': 150 }, { '--cw': 75, duration: .4, ease: 'power3.inOut', overwrite: true }); gsap.fromTo(boxLink, { backgroundColor: '#FFF3E6', color: '#1B0E0B' }, { backgroundColor: '#1B0E0B', color: '#FFF3E6', duration: .4, ease: 'power3.inOut', overwrite: true, clearProps: 'backgroundColor,color' }); }
      requestAnimationFrame(() => { measureSecs(); ScrollTrigger.refresh(); });
    }
  };
  const boxAdd = (id, d) => { const l = lines.find((x) => x.id === id); l.n = Math.max(0, l.n + d); boxDraw(d > 0 ? l.name + ' added.' : 'One ' + l.name + ' removed.'); };
  $$('.js-add').forEach((b) => {
    const label = b.textContent;
    let t = 0;
    b.addEventListener('click', () => {
      // the button says what happened for 1.2 s and keeps its width, so nothing around it moves
      if (!t) b.style.minWidth = b.offsetWidth + 'px';
      boxAdd(b.dataset.id, 1);
      b.textContent = 'In the box (' + countEl.textContent + ')';
      b.classList.add('is-in');
      clearTimeout(t);
      t = setTimeout(() => { t = 0; b.textContent = label; b.classList.remove('is-in'); }, 1200);
    });
  });
  lines.forEach((l) => {
    $('.js-plus', l.el).addEventListener('click', () => boxAdd(l.id, 1));
    $('.js-minus', l.el).addEventListener('click', () => { const next = l.n === 1; boxAdd(l.id, -1); if (next) (lines.find((x) => x.n) ? $('.js-plus', lines.find((x) => x.n).el) : $('a', emptyEl)).focus(); });
  });
  const dlg = $('#checkout');
  $('.js-checkout').addEventListener('click', () => { dlg.showModal(); lenis && lenis.stop(); });
  $('.js-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => lenis && lenis.start());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  /* ---------- Page change: a Flame curtain carries the target's name ---------- */
  const curtain = $('.curtain'), curtainName = $('.curtain__name');
  const names = { top: 'Scovra' };
  $$('a[data-curtain]').forEach((a) => (names[a.getAttribute('href').slice(1)] = a.dataset.curtain));
  let busy = false, introTl = null;
  const endIntro = () => { if (introTl && introTl.progress() < 1) introTl.progress(1); };
  const land = (target) => {
    measureSecs();
    const top = target.getBoundingClientRect().top + window.scrollY;
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true }); else window.scrollTo(0, top);
    ScrollTrigger.update();
    ($('h1, h2', target) || target).focus({ preventScroll: true });
  };
  const go = (id, back) => {
    const target = document.getElementById(id);
    if (!target || busy) return;
    endIntro();
    if (RM) { land(target); return; }
    busy = true;
    curtainName.textContent = names[id] || '';
    const far = innerHeight * 1.12, dir = back ? -1 : 1;
    gsap.timeline({ onComplete() { busy = false; } })
      .set(curtain, { y: far * dir, visibility: 'visible' })
      .to(curtain, { y: 0, duration: .45, ease: 'power3.in' })
      .call(land, [target])
      .to(curtain, { y: -far * dir, duration: .45, ease: 'expo.out' })
      .set(curtain, { visibility: 'hidden' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-curtain]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const id = a.getAttribute('href').slice(1);
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    go(id, false);
  });
  window.addEventListener('popstate', () => { const id = location.hash.slice(1) || 'top'; if (names[id]) go(id, true); });

  /* ---------- Cursor dot: follows the system cursor, never replaces it ---------- */
  const mouse = { x: -200, y: -200, seen: false, s: 0 };
  const dot = $('.dot'), heatChip = $('.frame__heat');
  const dotAt = { x: -200, y: -200 };
  // the dot takes the ink of the field under it
  const DOT = { char: 'var(--milk)', chili: 'var(--milk)', flame: 'var(--char)', milk: 'var(--char)' };
  let dotField = '';
  if (!RM) {
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mouse.x = e.clientX; mouse.y = e.clientY;
      if (!mouse.seen) { mouse.seen = true; dotAt.x = mouse.x; dotAt.y = mouse.y; }
      megas.forEach((m) => { m.ptr.x = mouse.x; m.ptr.y = mouse.y; m.ptr.to = 1; });
      peekAt.tx = mouse.x; peekAt.ty = mouse.y;
    }, { passive: true });
    root.addEventListener('mouseleave', () => { megas.forEach((m) => (m.ptr.to = 0)); mouse.seen = false; });
    // over links, buttons and the slider the dot steps aside, so it never covers a label
    if (FINE) document.addEventListener('pointerover', (e) => { dot.style.opacity = e.target.closest && e.target.closest('a, button, input, label, dialog') ? 0 : 1; });
  }

  /* ---------- One heat value drives the readout and the mercury line ---------- */
  const heat = { p: 0, shown: -1, merc: -1 };
  const heatEl = $('.js-heat'), mercEl = $('.js-mercury');
  const heroHeat = { p: INTRO ? 0 : toP(hero.shu) };
  const P = (s) => (s === hero ? heroHeat.p : toP(s.shu));

  // the hero's field follows its heat in the slider's four steps, one boil-over at a time
  const STEPS = [toP(2500), toP(25000), toP(100000)], STEP_FIELD = ['char', 'chili', 'flame', 'milk'];
  const heroUse = $('use', heroBottle), heatLinks = $$('.hero__heats a');
  let heroZone = 1, heroAt = 0, heroLive = !INTRO && !RM, simmer = INTRO || RM ? 0 : 1;
  const heroSet = (z, time) => {
    heroZone = z; heroAt = time;
    boil(hero, STEP_FIELD[z], .5);
    heroUse.setAttribute('href', '#b' + (z + 1));
    heatLinks.forEach((a, i) => a.classList.toggle('is-on', i === z));
    gsap.fromTo(heroBottle, { scale: .93, rotation: -7 }, { scale: 1, rotation: -3, duration: .5, ease: 'expo.out', overwrite: 'auto' });
  };
  heatLinks.forEach((a, i) => a.classList.toggle('is-on', i === heroZone));
  const frame = (time) => {
    const dt = Math.min(.05, Math.max(.001, time - last));
    last = time;
    const y = window.scrollY, vh = innerHeight;
    let cur = secs[0], inc = null;
    for (const s of secs) {
      const top = s.top - y;
      s.vis = top < vh && top + s.h > 0;
      if (top <= .5) cur = s; else if (top < vh && !inc) inc = s;
    }
    // hero: the pointer (or a finger on the word) plays the scale; left alone it simmers around No. 2
    if (heroLive && hero.vis) {
      const play = FINE && mouse.seen && y < vh * .5 && !busy;
      const to = play ? .08 + .92 * clamp(mouse.x / innerWidth, 0, 1) : time < touchUntil ? touchP : REST + .03 * Math.sin(TAU * time / 7);
      heroHeat.p += (to - heroHeat.p) * (1 - Math.exp(-dt * (play ? 6 : 3)));
      let z = 0;
      STEPS.forEach((t, i) => { if (heroHeat.p > t + (i < heroZone ? -.012 : .012)) z = i + 1; });
      if (z !== heroZone && !hero.tween && time - heroAt > .55) heroSet(z, time);
    }
    // heat
    let want = P(cur);
    if (inc) { const t = clamp(1 - (inc.top - y) / vh, 0, 1); want += (P(inc) - want) * ease(t); }
    heat.p = RM ? want : heat.p + (want - heat.p) * (1 - Math.exp(-dt * 7));
    const shown = Math.abs(want - heat.p) < .004 && !inc ? (cur === hero ? nice(toV(heroHeat.p)) : cur.shu) : nice(toV(heat.p));
    if (shown !== heat.shown) { heat.shown = shown; heatEl.textContent = fmt(shown); }
    const merc = Math.round(heat.p * 1000) / 1000;
    if (merc !== heat.merc) { heat.merc = merc; mercEl.style.transform = `scaleY(${Math.max(.004, merc)})`; }
    if (!phone.matches) {
      const r = heatChip.getBoundingClientRect();
      heatChip.classList.toggle('is-off', !secs.some((s, i) => { const b = s.top + s.h - y, n = secs[i + 1]; return r.top - 8 >= b - s.pb && (!n || r.bottom + 8 <= b + n.pt); }));
    }
    // type
    megas.forEach((m) => { if (m.sec.vis) { if (!FINE) m.phase = y * .012; m.tick(time, dt, y); } });
    if (!FINE && byId.sauces.vis) {
      const mid = y + vh / 2;
      let best = -1, d = vh * .32;
      rows.forEach((r) => { const q = Math.abs(r.mid - mid); if (q < d) { d = q; best = r.i; } });
      rowSet(best);
    }
    // cursor
    if (FINE && !RM && mouse.seen) {
      dotAt.x += (mouse.x - dotAt.x) * .18; dotAt.y += (mouse.y - dotAt.y) * .18;
      const under = inc && mouse.y > inc.top - y ? inc : cur;
      if (under.field !== dotField) { dotField = under.field; dot.style.setProperty('--dotc', DOT[dotField]); }
      dot.style.transform = `translate(${dotAt.x.toFixed(1)}px,${dotAt.y.toFixed(1)}px) scale(.16)`;
      if (peekAt.on) {
        peekAt.x += (peekAt.tx - peekAt.x) * .14; peekAt.y += (peekAt.ty - peekAt.y) * .14;
        gsap.set(peek, { x: peekX, y: clamp(peekAt.y - peekH * .5, 84, vh - peekH - 84) });
      }
    }
    // field
    if (field) {
      mouse.s += ((mouse.seen ? 1 : 0) - mouse.s) * (1 - Math.exp(-dt * 5));
      // at the top of the page the next colour simmers along the bottom edge
      const nxt = inc || (cur === hero ? secs[1] : null);
      const b = nxt && nxt.old ? nxt : cur.old ? cur : null;
      field.draw({
        t: time, edge: nxt ? nxt.top - y - vh * .04 * simmer * clamp(1 - y / (vh * .25), 0, 1) : -1e5, up: cur.field, down: nxt ? nxt.field : cur.field,
        old: b ? b.old : cur.field, level: b ? b.level : 1, side: b ? (b === nxt || !nxt ? 2 : 1) : 0, bands: b === hero ? hero.bands || 0 : 0,
        ptr: [mouse.x, mouse.y, mouse.s],
      });
    }
  };

  /* ---------- Layout: solve once, and again when the window changes ---------- */
  // the hero bottle stands on a letter joint, so both neighbours stay readable
  const placeBottle = () => {
    const w = megaHero.word, st = heroBottle.style;
    const r = w.el.getBoundingClientRect(), s = hero.el.getBoundingClientRect(), left = r.left - s.left + w.px;
    st.right = 'auto';
    if (tall.matches) {
      const f = w.lines[0].f, bh = CAP * BOTTLE * f;
      st.height = bh + 'px';
      st.bottom = 'auto';
      st.top = r.top - s.top + w.py + CAP * f - bh + 'px';
      st.left = left + w.L - bh * .4 + 'px';
    } else {
      st.height = st.top = st.bottom = '';
      st.left = '0px';
      megaHero.x0 = r.left - s.left;
      // the cap never slides under the legend
      const lg = heroHeats.getBoundingClientRect();
      megaHero.xMax = heroHeats.offsetParent && heroBottle.getBoundingClientRect().top < lg.bottom ? lg.left - 12 - s.left - heroBottle.clientHeight * .4 * .78 : 1e5;
    }
    megaHero.after();
  };
  const solveAll = () => {
    megas.forEach((m) => m.setup());
    placeBottle();
    fits.forEach((f) => f.solve());
    bigs.forEach((b) => b.solve());
    rowsSetup();
    tickSize();
    bigShow(whiteFit.p);
    scaleSet();
    measureSecs();
    peekH = peek.clientHeight;
    field && field.resize();
  };
  let rw = innerWidth, rh = innerHeight, rt = 0;
  window.addEventListener('resize', () => {
    // phones fire resize when the address bar slides; only a real change re-solves
    if (innerWidth === rw && Math.abs(innerHeight - rh) < 120) return;
    rw = innerWidth; rh = innerHeight;
    clearTimeout(rt);
    rt = setTimeout(() => { solveAll(); ScrollTrigger.refresh(); }, 120);
  });

  /* ---------- The opening ---------- */
  const introEls = { lines: $$('.hero .ln__i'), sub: $('.mega__sub'), bottle: $('.hero__bottle'), btns: $$('.hero__cta .btn'), heats: $('.hero__heats'), rise: $('.hero__rise'), read: $('.frame__heat') };
  const idle = () => { megas.forEach((m) => { m.hold = false; m.chars.forEach((c) => (c.d = c.w)); gsap.to(m, { idle: 1, duration: .5, ease: 'power3.out' }); }); };
  const playIntro = () => {
    const m = megaHero, lay = () => { m.word.layout(); m.after(); };
    // the rise passes through the whole scale: red, orange and white-hot run up the screen one after
    // the other (three fronts, GAP screen heights apart), then the heat snaps back to No. 2
    const T0 = .3, D = 1.2, GAP = .3, SNAP = 1.7;
    const at = (k, y) => T0 + D * (1.06 + k * GAP - y) / (1.22 + 2 * GAP);   // when front k passes the height y (0 top, 1 bottom)
    const ink = (f) => () => { hero.el.dataset.field = f; };
    introTl = gsap.timeline({ onComplete() { heroLive = true; heroAt = last; } });
    introTl
      .to(m.chars, { w: (i, c) => c.over, duration: .85, ease: 'power3.inOut', stagger: .08, onUpdate: lay }, .15)
      .to(heroHeat, { p: P_HI, duration: 1.25, ease: 'none' }, .2);
    if (field) introTl
      .call(() => { hero.old = 'char'; hero.field = 'milk'; hero.level = 0; hero.bands = GAP; }, null, T0)
      .to(hero, { level: 1, duration: D, ease: 'none' }, T0)
      .call(ink('flame'), null, at(1, .9))
      .call(ink('milk'), null, at(2, .5))
      .call(() => { hero.old = null; hero.bands = 0; hero.el.dataset.field = 'milk'; }, null, T0 + D);
    else introTl
      .fromTo(introEls.rise, { y: 0, yPercent: 102 }, { yPercent: 0, duration: 1, ease: 'power2.inOut' }, T0)
      .call(() => { hero.field = 'chili'; hero.el.dataset.field = 'chili'; gsap.set(introEls.rise, { display: 'none' }); }, null, T0 + 1);
    introTl
      .to(introEls.lines, { yPercent: 0, duration: .5, ease: 'expo.out', stagger: .05 }, 1.1)
      .to(introEls.btns, { autoAlpha: 1, y: 0, duration: .5, ease: 'expo.out', stagger: .05 }, 1.16)
      .to(introEls.heats, { autoAlpha: 1, duration: .4, ease: 'expo.out' }, 1.2)
      .to(introEls.bottle, { y: 0, rotation: -3, duration: .5, ease: 'expo.out' }, 1.2)
      .to(introEls.sub, { autoAlpha: 1, duration: .4, ease: 'expo.out' }, 1.3)
      // snap: the word lets go of its widest cut, the number drops to 9,000 and red takes the screen
      .call(() => { idle(); hero.field = 'chili'; hero.el.dataset.field = 'chili'; hero.el.classList.add('cut'); requestAnimationFrame(() => requestAnimationFrame(() => hero.el.classList.remove('cut'))); }, null, SNAP)
      .to(heroHeat, { p: REST, duration: .35, ease: 'expo.out' }, SNAP)
      .fromTo(introEls.read, { scaleX: .97 }, { scaleX: 1, duration: .35, ease: 'expo.out' }, SNAP)
      .to({ v: 0 }, { v: 1, duration: .45, onUpdate() { simmer = this.progress(); } }, SNAP + .05);
    const skip = () => { endIntro(); ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((n) => window.removeEventListener(n, skip)); };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((n) => window.addEventListener(n, skip, { passive: true }));
  };

  megas.forEach((m) => (m.hold = INTRO && m === megaHero));
  solveAll();
  boxDraw('');
  if (INTRO) {
    megaHero.chars.forEach((c) => (c.w = 50));
    megaHero.word.layout();
    hero.field = 'char';
    hero.el.dataset.field = 'char';
    gsap.set(introEls.lines, { yPercent: 115 });
    gsap.set([introEls.sub, introEls.heats, ...introEls.btns], { autoAlpha: 0 });
    gsap.set(introEls.btns, { y: 14 });
    gsap.set(introEls.bottle, { y: innerHeight - introEls.bottle.getBoundingClientRect().top + 40, rotation: -6 });
    root.classList.remove('pre');
    const start = () => { if (!introTl) playIntro(); };
    document.fonts.load('900 1em Anybody', 'SCOVRA').then(start, start);
    setTimeout(start, 1500);
  } else {
    megas.forEach((m) => (m.idle = RM ? 0 : 1));
    if (location.hash && document.getElementById(location.hash.slice(1))) requestAnimationFrame(() => land(document.getElementById(location.hash.slice(1))));
  }
  megas.forEach((m) => { if (!m.hold) m.idle = RM ? 0 : 1; });
  gsap.ticker.add(frame);
  document.fonts.ready.then(() => { tickSize(); measureSecs(); ScrollTrigger.refresh(); });
  new ResizeObserver(() => measureSecs()).observe(document.body);
}

if (gsap && ScrollTrigger && SplitText) boot();
else root.classList.remove('js', 'gl', 'pre');
