/* Decides the tier before first paint: js, rm (reduced motion), gl (colour field), pre (opening still to play). */
(function (w, d) {
  var c = d.documentElement.classList;
  var rm = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  c.add('js');
  if (rm) c.add('rm');
  else {
    if (w.WebGL2RenderingContext) c.add('gl');
    if (!w.location.hash) c.add('pre');
  }
  w.addEventListener('load', function () {
    if (!w.gsap || !w.ScrollTrigger || !w.SplitText) c.remove('js', 'gl', 'pre');
    w.setTimeout(function () { if (!w.scovra) c.remove('pre'); }, 3000);
  });
})(window, document);
