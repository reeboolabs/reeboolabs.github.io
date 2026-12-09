// The colour field: one canvas, one triangle, one fragment shader.
// It draws two flat colours and the boiling boundary between them, plus one optional
// boil-over inside a section (the opening, the slider steps).

const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;      // CSS px
uniform float uPx;      // device px per CSS px
uniform float uTime;
uniform float uEdge;    // y of the section boundary, CSS px from the top
uniform vec3 uUp, uDown, uOld, uFlame, uChili;
uniform vec4 uSUp, uSDown, uSOld;   // pointer spot: colour to lean towards, amount
uniform float uLevel;   // 0..1, how far the boil-over has risen
uniform int uSide;      // 0 none, 1 above the boundary, 2 below it
uniform float uBands;   // the opening: red and orange run ahead of the last colour, this far apart (screen heights)
uniform vec3 uPtr;      // x, y in CSS px, strength
out vec4 outColor;

float hash(vec2 p){
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p){
  float s = 0., a = .5;
  for (int i = 0; i < 3; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= .5; }
  return s / .875;
}
// The surface of the incoming colour: a line at y0 that sags downwards by up to amp.
float surf(float x, float y0, float amp, float seed){
  return y0 + amp * fbm(vec2(x / uRes.y * 2.4 + seed, uTime * .42 + seed * 3.1));
}
// Bubbles that swell out of the surface, rise a little and pop.
float bubbles(vec2 p, float y0, float amp, float seed){
  float h = uRes.y, cell = h * .1, d = -1e4;
  float ci = floor(p.x / cell);
  for (int k = -1; k <= 1; k++){
    float c = ci + float(k);
    float sp = .32 + .5 * hash(vec2(c, seed));
    float tt = uTime * sp + hash(vec2(c, seed + 7.)) * 9.;
    float life = fract(tt), cyc = floor(tt);
    float big = hash(vec2(c + cyc * .37, seed + 21.));
    float cx = (c + .22 + .56 * hash(vec2(c + cyc * .13, seed + 5.))) * cell;
    float r = h * (.007 + .019 * big * big) * smoothstep(0., .3, life) * (1. - smoothstep(.84, .88, life));
    float cy = surf(cx, y0, amp, seed) + r * .8 - life * (r * 1.25 + h * .008);
    d = max(d, r - length(p - vec2(cx, cy)));
  }
  return d;
}
float smax(float a, float b, float k){
  float h = clamp(.5 + .5 * (a - b) / k, 0., 1.);
  return mix(b, a, h) + k * h * (1. - h);
}
// Signed distance into the incoming colour (positive = inside it), CSS px.
float liquid(vec2 p, float y0, float amp, float seed){
  float s = surf(p.x, y0, amp, seed);
  float sl = (surf(p.x + 2., y0, amp, seed) - surf(p.x - 2., y0, amp, seed)) * .25;
  float d = (p.y - s) / sqrt(1. + sl * sl);
  return smax(d, bubbles(p, y0, amp, seed), uRes.y * .011);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uPx - gl_FragCoord.y) / uPx;
  float h = uRes.y;
  float aa = .8 / uPx;
  float rim0 = max(3., h * .0045), rim1 = max(7., h * .0105);
  vec3 up = uUp, dn = uDown;
  vec4 sUp = uSUp, sDn = uSDown;
  float rimB = 0.;
  if (uSide != 0){
    float yb = h * 1.06 - uLevel * h * (1.22 + 2. * uBands);
    float db = liquid(p, yb, h * .09, 11.);
    float mb = smoothstep(-aa, aa, db);
    rimB = (1. - smoothstep(rim0, rim1, db)) * mb;
    vec3 to = uSide == 1 ? uUp : uDown;
    if (uBands > 0.){
      float m2 = smoothstep(-aa, aa, liquid(p, yb + uBands * h, h * .09, 23.));
      float m3 = smoothstep(-aa, aa, liquid(p, yb + 2. * uBands * h, h * .09, 37.));
      to = mix(mix(uChili, uFlame, m2), to, m3);
    }
    if (uSide == 1){ up = mix(uOld, to, mb); sUp = mix(uSOld, uSUp, mb); }
    else { dn = mix(uOld, to, mb); sDn = mix(uSOld, uSDown, mb); }
  }
  float d = liquid(p, uEdge, h * .052, 3.);
  float m = smoothstep(-aa, aa, d);
  vec3 col = mix(up, dn, m);
  vec4 sp = mix(sUp, sDn, m);
  float rim = (1. - smoothstep(rim0, rim1, d)) * m;
  rim = max(rim, rimB * (uSide == 1 ? 1. - m : m));
  col = mix(col, uFlame, rim);
  // idle shimmer, under 2 percent
  float sh = fbm(p / h * 1.7 + vec2(0., uTime * .06));
  col *= 1. + .016 * sin(6.2832 * (uTime / 6. + sh));
  // warm spot under the pointer; it leans towards a colour that keeps the ink readable
  float q = length(p - uPtr.xy) / (.18 * min(uRes.x, uRes.y));
  float spot = 1. - smoothstep(0., 1., q);
  col = mix(col, sp.rgb, sp.a * spot * spot * uPtr.z * (1. - rim));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 255.;
  outColor = vec4(col, 1.);
}`;

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
export const COLORS = { char: hex('#1B0E0B'), chili: hex('#D0140A'), flame: hex('#FF9A1F'), milk: hex('#FFF3E6') };
// Pointer spot per field: target colour and amount.
const SPOT = { chili: ['char', .12], char: ['chili', .1], flame: ['char', .1], milk: ['flame', .08] };
const spot = (name) => [...COLORS[SPOT[name][0]], SPOT[name][1]];

export function createField(canvas, onLost) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());
  const U = {};
  ['uRes', 'uPx', 'uTime', 'uEdge', 'uUp', 'uDown', 'uOld', 'uFlame', 'uSUp', 'uSDown', 'uSOld', 'uLevel', 'uSide', 'uPtr', 'uChili', 'uBands'].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
  gl.uniform3fv(U.uFlame, COLORS.flame);
  gl.uniform3fv(U.uChili, COLORS.chili);

  let w = 0, h = 0, px = 1, last = -1, lost = false, key = '';
  const small = matchMedia('(max-width: 719px)');
  const resize = () => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    px = Math.min(window.devicePixelRatio || 1, 1.5) * (small.matches ? .75 : 1);
    canvas.width = Math.max(1, Math.round(w * px));
    canvas.height = Math.max(1, Math.round(h * px));
    gl.viewport(0, 0, canvas.width, canvas.height);
    key = '';
  };
  resize();
  gl.clearColor(...COLORS.char, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; onLost && onLost(); });

  // s: { t, edge, up, down, old, level, side, bands, ptr: [x, y, strength] }; names are field names.
  // Draws at once when the picture changed, otherwise at most 30 times a second for the shimmer.
  const draw = (s) => {
    if (lost) return;
    const live = s.edge > -h * .2 && s.edge < h * 1.2;
    const k = [s.edge | 0, s.up, s.down, s.old, s.side, s.level.toFixed(3), s.ptr[0] | 0, s.ptr[1] | 0, s.ptr[2].toFixed(2)].join();
    if (!live && !s.side && k === key && s.t - last < 1 / 30) return;
    key = k;
    last = s.t;
    gl.uniform2f(U.uRes, w, h);
    gl.uniform1f(U.uPx, px);
    gl.uniform1f(U.uTime, s.t % 3600);
    gl.uniform1f(U.uEdge, s.edge);
    gl.uniform3fv(U.uUp, COLORS[s.up]);
    gl.uniform3fv(U.uDown, COLORS[s.down]);
    gl.uniform3fv(U.uOld, COLORS[s.old]);
    gl.uniform4fv(U.uSUp, spot(s.up));
    gl.uniform4fv(U.uSDown, spot(s.down));
    gl.uniform4fv(U.uSOld, spot(s.old));
    gl.uniform1f(U.uLevel, s.level);
    gl.uniform1i(U.uSide, s.side);
    gl.uniform1f(U.uBands, s.bands || 0);
    gl.uniform3f(U.uPtr, s.ptr[0], s.ptr[1], s.ptr[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { draw, resize };
}
