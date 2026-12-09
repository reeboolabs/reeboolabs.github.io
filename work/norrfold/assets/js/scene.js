// Norrfold scene. Units are metres: x along the length, z along the depth, y up.
// The glazed front wall stands at z = +1.8. Everything is built here from boxes,
// planes and cones; the grain, the part numbers and the sky are drawn in code.
import * as THREE from 'three';

const D2R = Math.PI / 180;
const BAY = 1.2;
const Y_HEAD = 0.15;          // top of the ground screws
const Y_WALL = 0.37;          // top of the floor cassettes, base of the walls
const H_BACK = 2.4;
const H_FRONT = 2.9;
const TAN = Math.tan(8 * D2R);
const SLOTS = 7;              // bay slots: 0 and 6 are the solid end bays
const END_W = (3.6 - 0.32) / 3;
export const raiseEnd = 3.5;  // seconds on the raise clock

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
// expo.out with a small push past the seat near the end (about 3% overshoot)
const seat = (t, k = 0.036) => expoOut(t) + k * Math.pow(Math.sin(Math.PI * clamp01((t - 0.35) / 0.65)), 2);

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (x, y) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
const vnoise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
};
const groundY = (x, z) => {
  const m = sstep(7, 16, Math.hypot(x, z));
  return m * 0.35 * (0.65 * vnoise(x * 0.06 + 11.3, z * 0.06 + 5.1) + 0.35 * vnoise(x * 0.17 + 3.7, z * 0.17 + 9.2));
};

/* ---------- colour: scene-linear values that tone-map to an exact page hex ---------- */
const ACES_IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert();
const ACES_OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert();
function pre(hex, exposure) {
  const c = new THREE.Color(hex);
  const v = new THREE.Vector3(c.r, c.g, c.b).applyMatrix3(ACES_OUT);
  for (const k of ['x', 'y', 'z']) {
    const y = Math.min(Math.max(v[k], 0), 0.98);
    const a = 1 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, d = -(0.000090537 + 0.238081 * y);
    v[k] = (-b + Math.sqrt(b * b - 4 * a * d)) / (2 * a);
  }
  v.applyMatrix3(ACES_IN).multiplyScalar(0.6 / exposure);
  return new THREE.Color(Math.max(v.x, 0), Math.max(v.y, 0), Math.max(v.z, 0));
}

/* ---------- geometry helpers ---------- */
function box(w, h, d, x, y, z, cols) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  const c = new Float32Array(72);
  for (let f = 0; f < 6; f++) {
    const k = Array.isArray(cols) ? cols[f] : cols;
    for (let v = 0; v < 4; v++) k.toArray(c, (f * 4 + v) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
// A box whose four edges along one axis are chamfered by c (metres, or [across, through]), so they catch the light.
// cols as in box(): one colour, or six in the order +x -x +y -y +z -z.
function cbox(w, h, d, x, y, z, cols, c = 0.006, axis = 'y') {
  const [A, B, L] = axis === 'y' ? [w, d, h] : axis === 'z' ? [h, w, d] : [d, h, w];
  const [ca, cb] = Array.isArray(c) ? c : [c, c];
  const a = A / 2, b = B / 2, l = L / 2;
  const ring = [[a - ca, b], [a, b - cb], [a, -b + cb], [a - ca, -b], [-a + ca, -b], [-a, -b + cb], [-a, b - cb], [-a + ca, b]];
  // canonical (across, along, through) to world x, y, z
  const world = (p, q, r) => (axis === 'y' ? [p, q, r] : axis === 'z' ? [r, p, q] : [q, r, p]);
  const pos = [], nor = [], uv = [], col = [];
  const pick = (n) => {
    if (!Array.isArray(cols)) return cols;
    const m = Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2]));
    const out = new THREE.Color(0, 0, 0); let k = 0;
    for (let i = 0; i < 3; i++) if (Math.abs(n[i]) > m - 0.02) { out.add(cols[i * 2 + (n[i] < 0 ? 1 : 0)]); k++; }
    return out.multiplyScalar(1 / k);
  };
  const tri = (v, n, t, k) => {
    // wind each triangle to face along n
    const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const order = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const i of order) { pos.push(v[i][0] + x, v[i][1] + y, v[i][2] + z); nor.push(n[0], n[1], n[2]); uv.push(t[i][0], t[i][1]); k.toArray(col, col.length); }
  };
  let run = 0;
  const total = ring.reduce((s2, p, i) => s2 + Math.hypot(ring[(i + 1) % 8][0] - p[0], ring[(i + 1) % 8][1] - p[1]), 0);
  for (let i = 0; i < 8; i++) {
    const p = ring[i], q = ring[(i + 1) % 8];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    // outward normal of the side, in the canonical frame; the mesh may be scaled later, three corrects for that
    const n = world((q[1] - p[1]) / len, 0, -(q[0] - p[0]) / len).map((v2) => -v2);
    const mid = world((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2);
    if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) for (let j = 0; j < 3; j++) n[j] = -n[j];
    const u0 = run / total, u1 = (run + len) / total; run += len;
    const v = [world(p[0], l, p[1]), world(q[0], l, q[1]), world(q[0], -l, q[1]), world(p[0], -l, p[1])];
    const t = [[u0, 1], [u1, 1], [u1, 0], [u0, 0]];
    const k = pick(n);
    tri([v[0], v[1], v[2]], n, [t[0], t[1], t[2]], k);
    tri([v[0], v[2], v[3]], n, [t[0], t[2], t[3]], k);
  }
  for (const side of [1, -1]) {
    const n = world(0, side, 0), k = pick(n);
    for (let i = 1; i < 7; i++) {
      const f = [ring[0], ring[i], ring[i + 1]];
      tri(f.map((p) => world(p[0], side * l, p[1])), n, f.map((p) => [p[0] / A + 0.5, p[1] / B + 0.5]), k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function tint(g, colour) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colour.toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function merge(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color']) {
    if (!parts[0].attributes[name]) continue;
    const size = parts[0].attributes[name].itemSize;
    const arr = new Float32Array(parts.reduce((s, g) => s + g.attributes[name].array.length, 0));
    let o = 0;
    for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

export function createScene({ canvas, lite, onLost }) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x1b2a2e, 1);
  renderer.info.autoReset = false;
  let maxDpr = lite ? 1.5 : 2;
  let low = lite;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1.6, 0.5, 400);

  /* ---------- the three light phases ---------- */
  const EXPO = [2.0, 1.12, 1.15];
  const fogKeys = ['#1B2A2E', '#DDE3DF', '#101C26'].map((h, i) => pre(h, EXPO[i]));
  const topKeys = ['#0F1A1E', '#B9CBD3', '#0A121A'].map((h, i) => pre(h, EXPO[i]));
  const sunKeys = ['#FFD9B0', '#FFF4E0', '#FF9E6B'].map((h) => new THREE.Color(h));
  // fill light, scene-linear: a cool sky against the warm sun
  const hemiSky = [[0.34, 0.54, 0.8], [0.78, 0.86, 0.94], [0.14, 0.27, 0.56]].map((c) => new THREE.Color().setRGB(c[0], c[1], c[2]));
  const hemiGnd = [[0.05, 0.06, 0.06], [0.5, 0.47, 0.4], [0.012, 0.018, 0.03]].map((c) => new THREE.Color().setRGB(c[0], c[1], c[2]));

  const U = {
    fogCol: { value: new THREE.Color() },
    fogDen: { value: 0.028 },
    mist: { value: 0.8 },
    lamp: { value: 0 },
    lampCol: { value: new THREE.Color('#FFB25C') },
    lampPos: { value: new THREE.Vector3() },      // view space
    lampW: { value: new THREE.Vector3() },        // world space
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    scatter: { value: new THREE.Color(0, 0, 0) },  // warm haze towards the low sun at dawn
    horizon: { value: new THREE.Color(0, 0, 0) },  // glow along the horizon: far trees fade into it, band by band
    sweep: { value: new THREE.Vector2(1, 0.3) },   // x: how far the first sunlight has crossed the site, y: sun strength ahead of it
    ao: { value: new THREE.Vector4(3, 1.8, 2.8, 0.45) },   // footprint of the cabin on the ground: half length, back, front, strength
  };
  const horizonKeys = [[0.2, 0.19, 0.155], [0.05, 0.05, 0.045], [0.012, 0.02, 0.034]].map((c) => new THREE.Color().setRGB(c[0], c[1], c[2]));
  const NF_GLOW = 'float nfGlow(float y) { return smoothstep(-0.2, 0.02, y) * exp(-max(y, 0.0) * 5.0); }\n';
  // Fog and dither are applied before tone mapping, so a fully fogged pixel lands on the page colour.
  // The cabin takes half the fog, so it stays crisp; a low mist hides the feet of the pines.
  const FOG_GLSL = `
    vec3 nfW = cameraPosition + (-vViewPosition) * mat3(viewMatrix);
    NF_BEFORE_FOG
    float fogD = length(vViewPosition) * uFogDen * NF_FOG;
    float nfMist = uMist * exp(-max(nfW.y, 0.0) * 0.5) * smoothstep(9.0, 24.0, length(nfW.xz));
    vec3 nfDir = normalize(nfW - cameraPosition);
    float nfSun = max(dot(nfDir, uSunDir), 0.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogCol + uHorizon * nfGlow(nfDir.y) + uScatter * nfSun * nfSun, 1.0 - exp(-fogD * fogD) * (1.0 - nfMist));
    gl_FragColor.rgb *= 1.0 + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
    #include <tonemapping_fragment>`;
  // light from the window on timber: no light object, so nothing leaks through the walls onto the ground
  // the first sunlight crosses the site from the sun's side while the roof lands
  const SWEEP_GLSL = `#include <lights_fragment_end>
    if (uSweep.x < 1.0) {
      vec3 sp = cameraPosition + (-vViewPosition) * mat3(viewMatrix);
      float sw = mix(uSweep.y, 1.0, smoothstep(-3.0, 3.0, mix(-17.0, 24.0, uSweep.x) - (sp.x * 0.85 + sp.y * 0.55 - sp.z * 0.2)));
      reflectedLight.directDiffuse *= sw;
      reflectedLight.directSpecular *= sw;
    }`;
  const LAMP_GLSL = `
    if (uLamp > 0.0) {
      vec3 lv = uLampPos + vViewPosition;
      float ld = length(lv);
      // the light only leaves the cabin through the glazed bays
      vec3 wp = cameraPosition + (-vViewPosition) * mat3(viewMatrix);
      float t = clamp((1.83 - uLampW.z) / max(wp.z - uLampW.z, 0.001), 0.0, 1.0);
      vec2 c = mix(uLampW.xy, wp.xy, t);
      float open = smoothstep(1.86, 1.7, abs(c.x)) * smoothstep(uLampW.y - 1.72, uLampW.y - 1.6, c.y) * smoothstep(uLampW.y + 1.14, uLampW.y + 1.04, c.y);
      float inside = step(abs(wp.x), 2.94) * step(-1.76, wp.z) * step(wp.z, 1.7);
      float vis = wp.z > 1.83 ? open : inside;
      reflectedLight.directDiffuse += diffuseColor.rgb * uLampCol * (vis * uLamp * max(dot(normal, lv / ld), 0.0) / (1.0 + ld * ld * 0.3));
    }`;
  function patch(mat, key, extra, fogK = 1, before = '', decl = '') {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFogCol = U.fogCol;
      sh.uniforms.uFogDen = U.fogDen;
      sh.uniforms.uMist = U.mist;
      sh.uniforms.uLamp = U.lamp;
      sh.uniforms.uLampCol = U.lampCol;
      sh.uniforms.uLampPos = U.lampPos;
      sh.uniforms.uLampW = U.lampW;
      sh.uniforms.uSunDir = U.sunDir;
      sh.uniforms.uScatter = U.scatter;
      sh.uniforms.uHorizon = U.horizon;
      sh.uniforms.uSweep = U.sweep;
      sh.uniforms.uAO = U.ao;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uFogCol, uLampCol, uLampPos, uLampW, uSunDir, uScatter, uHorizon;\nuniform float uFogDen, uMist, uLamp;\nuniform vec2 uSweep;\nuniform vec4 uAO;\n' + NF_GLOW + decl)
        .replace('#include <tonemapping_fragment>', FOG_GLSL.replace('NF_FOG', fogK.toFixed(2)).replace('NF_BEFORE_FOG', before))
        .replace('#include <lights_fragment_end>', SWEEP_GLSL + (fogK < 1 ? LAMP_GLSL : ''));
      if (extra) extra(sh);
    };
    mat.customProgramCacheKey = () => 'nf-' + key;
    return mat;
  }

  /* ---------- timber ---------- */
  const T1 = new THREE.Color('#D8BE94'), T2 = new THREE.Color('#CDB086'), T3 = new THREE.Color('#E2CBA5');
  const DARK = new THREE.Color('#2B3134');
  const tones = [T1, T2, T3];

  // Spruce, drawn once: long streaks, a few cathedral arches and knots. The same strokes make the bump map.
  function grainTextures() {
    const mk = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 1024; return c; };
    const cc = mk(), cb = mk();
    const x = cc.getContext('2d'), h = cb.getContext('2d');
    const r = mulberry(7);
    x.fillStyle = '#f1eee8'; x.fillRect(0, 0, 512, 1024);
    h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 1024);
    let v = 0;
    for (let i = 0; i < 512; i++) {            // fine streaks along the board
      v = v * 0.78 + (r() - 0.5) * 0.5;
      const a = Math.min(Math.abs(v) * 0.16, 0.085);
      x.fillStyle = v > 0 ? `rgba(255,250,240,${a})` : `rgba(96,58,22,${a})`;
      x.fillRect(i, 0, 1, 1024);
      h.fillStyle = v > 0 ? `rgba(255,255,255,${a * 2.2})` : `rgba(0,0,0,${a * 2.2})`;
      h.fillRect(i, 0, 1, 1024);
    }
    for (let i = 0; i < 260; i++) {            // shorter, darker fibres; they wrap, so the texture tiles
      const px = r() * 512, py = r() * 1024, len = 70 + r() * 460, w = 0.8 + r() * 1.6, a = 0.025 + r() * 0.05;
      for (const [c, col] of [[x, `rgba(104,62,24,${a})`], [h, `rgba(0,0,0,${a * 2.4})`]]) {
        c.fillStyle = col;
        c.fillRect(px, py, w, len);
        if (py + len > 1024) c.fillRect(px, 0, w, py + len - 1024);
      }
    }
    for (let i = 0; i < 9; i++) {              // growth rings cut along the board, and a knot inside some of them
      const px = 30 + r() * 452, py = 60 + r() * 900, n = 4 + Math.floor(r() * 4);
      for (const [c, col] of [[x, 'rgba(120,74,30,0.11)'], [h, 'rgba(0,0,0,0.2)']]) {
        c.strokeStyle = col; c.lineWidth = 1.3;
        for (let k = 1; k <= n; k++) { c.beginPath(); c.ellipse(px, py, 3.2 * k, 30 * k + 18, 0, 0, Math.PI * 2); c.stroke(); }
      }
      if (i % 3 === 0) {
        for (const [c, col] of [[x, 'rgba(86,50,20,0.34)'], [h, 'rgba(0,0,0,0.5)']]) { c.fillStyle = col; c.beginPath(); c.ellipse(px, py, 3.4, 5.5, 0, 0, Math.PI * 2); c.fill(); }
      }
    }
    return [cc, cb].map((c, i) => {
      const t = new THREE.CanvasTexture(c);
      if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return t;
    });
  }
  const [grain, grainBump] = grainTextures();
  const timber = patch(new THREE.MeshStandardMaterial({ map: grain, bumpMap: grainBump, bumpScale: 1.6, vertexColors: true, roughness: 0.74, metalness: 0 }), 'timber', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vMapUv.x += fract(float(gl_InstanceID) * 0.618034);
        vBumpMapUv.x += fract(float(gl_InstanceID) * 0.618034);
      #endif`);
  }, 0.5);
  // bench, lamp and handle: plain painted or oiled parts, lit like the timber
  const plain = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 }), 'plain', null, 0.5);

  /* ---------- part geometry ---------- */
  // Wall panel: base at y = 0, outward face is +z. Plywood inside, dark membrane and battens outside.
  function panelGeometry(w, heightAt) {
    const g = merge([
      cbox(w, 1, 0.12, 0, 0.5, -0.02, [T2, T2, T2, T2, DARK, T3], 0.006),
      box(0.045, 1, 0.02, -w / 2 + 0.1, 0.5, 0.05, T1),
      box(0.045, 1, 0.02, 0, 0.5, 0.05, T1),
      box(0.045, 1, 0.02, w / 2 - 0.1, 0.5, 0.05, T1),
    ]);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0.5 ? heightAt(p.getX(i)) : 0);
    g.computeBoundingSphere();
    return g;
  }
  const frameGeometry = merge([
    cbox(0.09, H_FRONT, 0.16, -0.555, H_FRONT / 2, 0, T1, 0.008),
    cbox(0.09, H_FRONT, 0.16, 0.555, H_FRONT / 2, 0, T1, 0.008),
    cbox(1.02, 0.09, 0.16, 0, 0.045, 0, T2, 0.008, 'x'),
    cbox(1.02, 0.09, 0.16, 0, H_FRONT - 0.045, 0, T2, 0.008, 'x'),
  ]);
  const glassGeometry = new THREE.BoxGeometry(1.02, H_FRONT - 0.18, 0.024).translate(0, H_FRONT / 2, 0.02);
  const floorGeometry = cbox(BAY, 0.22, 3.6, 0, 0, 0, [T2, T2, T3, DARK, T2, T2], 0.008, 'z');
  const ROOF_LEN = 4.35 / Math.cos(8 * D2R);
  const roofGeometry = cbox(BAY, 0.26, ROOF_LEN, 0, 0, 0, [T2, T2, DARK, T3, T1, T2], 0.01, 'z');
  // one board, 1 x 1 x 1 before scaling: local x is its width, y its length, z its thickness; a 4 mm chamfer on the long edges
  const boardGeometry = cbox(1, 1, 1, 0, 0, 0, new THREE.Color(1, 1, 1), [0.035, 0.2]);
  { const uv = boardGeometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.24); }
  const screwGeometry = merge([
    new THREE.CylinderGeometry(0.045, 0.045, 1.2, 10).translate(0, -0.6, 0),
    new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12).translate(0, -0.01, 0),
    new THREE.CylinderGeometry(0.14, 0.14, 0.012, 12).rotateZ(0.14).translate(0, -0.86, 0),
    new THREE.CylinderGeometry(0.12, 0.12, 0.012, 12).rotateZ(-0.14).translate(0, -1.02, 0),
    new THREE.ConeGeometry(0.045, 0.16, 10).rotateX(Math.PI).translate(0, -1.28, 0),
  ]);

  function instanced(geometry, material, count, cast = true) {
    const m = new THREE.InstancedMesh(geometry, material, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  const floorMesh = instanced(floorGeometry, timber, SLOTS);
  const backMesh = instanced(panelGeometry(BAY, () => H_BACK), timber, SLOTS);
  const frontMesh = instanced(panelGeometry(BAY, () => H_FRONT), timber, 2);
  const frameMesh = instanced(frameGeometry, timber, 5);
  const roofMesh = instanced(roofGeometry, timber, SLOTS);
  const BOARD_CAP = 200;
  const boardMesh = instanced(boardGeometry, timber, BOARD_CAP);
  const screwMat = patch(new THREE.MeshStandardMaterial({ color: '#8C979A', roughness: 0.55, metalness: 0.15 }), 'screw', null, 0.5);
  const screwMesh = instanced(screwGeometry, screwMat, 10);

  // End walls: three panels each, tops cut to the roof slope.
  const endZ = [-END_W, 0, END_W];
  const endMeshes = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < 3; i++) {
      const sign = side === 0 ? 1 : -1;       // left end: local x runs towards +z; right end: towards -z
      const g = panelGeometry(END_W, (x) => H_BACK + (endZ[i] + sign * x + 1.8) * TAN);
      const m = new THREE.Mesh(g, timber);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      endMeshes.push(m);
    }
  }

  /* ---------- glass ---------- */
  const glassMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uFogCol: U.fogCol, uFogDen: U.fogDen,
      uSkyH: { value: new THREE.Color() }, uSkyT: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
      uAmber: { value: new THREE.Color('#FFB25C') },
      uTint: { value: new THREE.Color('#9FB7BD') },
      uGlow: { value: 0 }, uGlint: { value: -1 }, uHorizon: U.horizon,
    },
    vertexShader: `
      varying vec3 vWorld; varying vec3 vNorm; varying vec2 vUv; varying vec3 vViewPosition;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 w = modelMatrix * p;
        vWorld = w.xyz;
        vNorm = normalize(mat3(modelMatrix) * n);
        vUv = uv;
        vec4 mv = viewMatrix * w;
        vViewPosition = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uFogCol, uSkyH, uSkyT, uSunDir, uSunCol, uAmber, uTint, uHorizon;
      uniform float uFogDen, uGlow, uGlint;
      varying vec3 vWorld; varying vec3 vNorm; varying vec2 vUv; varying vec3 vViewPosition;
      ${NF_GLOW}
      void main() {
        vec3 N = normalize(vNorm);
        vec3 V = normalize(cameraPosition - vWorld);
        if (dot(N, V) < 0.0) N = -N;
        vec3 R = reflect(-V, N);
        float ndv = max(dot(N, V), 0.0);
        float fres = 0.06 + 0.94 * pow(1.0 - ndv, 5.0);
        // what a pane reflects: sky at its head, the horizon glow, then the dark tree line towards its foot
        float ry = R.y + 0.2 + (vUv.y - 0.5) * 0.42;
        vec3 sky = mix(uSkyH + uHorizon * nfGlow(ry - 0.1) * 1.4, uSkyT, 1.0 - exp(-max(ry - 0.1, 0.0) * 4.0));
        float trees = smoothstep(0.17, 0.07, ry + 0.03 * sin(R.x * 23.0 + vWorld.x * 2.9) + 0.016 * sin(R.x * 71.0 + vWorld.x * 9.0));
        vec3 env = mix(sky, uSkyH * 0.3, trees * 0.85);
        float sd = max(dot(normalize(vec3(R.x, abs(R.y) + 0.12, R.z)), uSunDir), 0.0);
        vec3 sun = uSunCol * (pow(sd, 90.0) * 0.035 + pow(sd, 2400.0) * 0.5);
        // one soft band of light that crosses the panes while the front wall seats
        float band = exp(-pow((vWorld.x + vWorld.y * 0.45 - mix(-5.5, 6.5, uGlint)) / 0.7, 2.0)) * step(0.0, uGlint) * sin(3.14159 * clamp(uGlint, 0.0, 1.0));
        float sheen = smoothstep(0.15, 1.0, vUv.y + (vUv.x - 0.5) * 0.35);
        float refl = clamp(fres * 1.3 + 0.07 + 0.13 * sheen * (1.0 - trees), 0.0, 1.0);
        vec3 add = sun + uSunCol * band * 0.3;
        float alpha = clamp(refl + band * 0.4 + sun.r * 0.4, 0.0, 1.0);
        vec3 col = (env * refl + add) / max(alpha, 0.001);
        float lamp = uGlow * (0.45 + 0.55 * smoothstep(1.0, 0.0, vUv.y));
        col += uAmber * lamp * 0.24;
        alpha = max(alpha, clamp(lamp * 0.16, 0.0, 0.4));
        gl_FragColor = vec4(col, alpha);
        float fogD = length(vViewPosition) * uFogDen * 0.5;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogCol, 1.0 - exp(-fogD * fogD));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const glassMesh = instanced(glassGeometry, glassMat, 5, false);
  glassMesh.receiveShadow = false;
  glassMesh.renderOrder = 3;

  /* ---------- a few things inside: a bench, a pendant lamp, a door handle ---------- */
  const bench = new THREE.Mesh(merge([
    cbox(1.6, 0.05, 0.42, 0, 0.455, 0, [T3, T3, T3, T2, T1, T1], 0.006, 'x'),
    cbox(0.045, 0.43, 0.38, -0.68, 0.215, 0, T2, 0.004, 'y'),
    cbox(0.045, 0.43, 0.38, 0.68, 0.215, 0, T2, 0.004, 'y'),
  ]), timber);
  bench.castShadow = bench.receiveShadow = true;
  const lamp = new THREE.Mesh(merge([
    tint(new THREE.CylinderGeometry(0.006, 0.006, 0.74, 5).translate(0, -0.37, 0), DARK),
    tint(new THREE.CylinderGeometry(0.035, 0.2, 0.17, 18, 1, true).translate(0, -0.82, 0), DARK),
  ]), plain);
  plain.side = THREE.DoubleSide;
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0x555555 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10).translate(0, -0.86, 0), bulbMat);
  lamp.add(bulb);
  const handle = new THREE.Mesh(merge([
    box(0.024, 0.34, 0.024, 0, 0, 0.05, DARK),
    box(0.016, 0.016, 0.05, 0, 0.13, 0.025, DARK),
    box(0.016, 0.016, 0.05, 0, -0.13, 0.025, DARK),
  ]), plain);
  for (const m of [bench, lamp, handle]) { m.frustumCulled = false; scene.add(m); }

  /* ---------- stencilled part numbers ---------- */
  const DECAL_CAP = 30, COLS = 8, ROWS = 6;
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = 1024; atlasCanvas.height = 384;
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const decalNames = [];
  function drawAtlas() {
    const x = atlasCanvas.getContext('2d');
    x.clearRect(0, 0, 1024, 384);
    x.font = '500 40px "DM Mono", ui-monospace, monospace';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#fff';
    decalNames.forEach((name, i) => x.fillText(name, (i % COLS) * 128 + 64, Math.floor(i / COLS) * 64 + 34));
    atlas.needsUpdate = true;
  }
  const decalGeometry = new THREE.PlaneGeometry(0.46, 0.23);
  const cells = new Float32Array(DECAL_CAP * 2);
  decalGeometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
  const decalMat = patch(new THREE.MeshStandardMaterial({ map: atlas, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'decal', (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vMapUv * vec2(${(1 / COLS).toFixed(5)}, ${(1 / ROWS).toFixed(5)}) + aCell;`);
  }, 0.5);
  const decalMesh = instanced(decalGeometry, decalMat, DECAL_CAP, false);
  decalMesh.receiveShadow = true;
  decalMesh.renderOrder = 2;
  decalMesh.castShadow = false;
  const INK = new THREE.Color('#6B5536'), CHALK = new THREE.Color('#9AA6A6');
  let decalCount = 0;
  function addDecal(name, colour) {
    const i = decalCount++;
    decalNames.push(name);
    cells[i * 2] = (i % COLS) / COLS;
    cells[i * 2 + 1] = 1 - (Math.floor(i / COLS) + 1) / ROWS;
    decalMesh.setColorAt(i, colour);
    return i;
  }
  const pad = (n) => String(n).padStart(2, '0');
  const N22 = [0, 1, 2, 3, 6];                 // slots present on the N22
  const serial = (b) => (N22.indexOf(b) >= 0 ? N22.indexOf(b) + 1 : b + 2);   // 1..5, then 6 and 7 for the added bays
  const dFloor = [], dRoof = [], dBack = [], dEnd = [], dFront = [];
  for (let b = 0; b < SLOTS; b++) dFloor[b] = addDecal('F' + pad(serial(b)), INK);
  for (let b = 0; b < SLOTS; b++) dRoof[b] = addDecal('R' + pad(serial(b)), CHALK);
  for (let b = 0; b < SLOTS; b++) dBack[b] = addDecal('W' + pad(N22.indexOf(b) >= 0 ? N22.indexOf(b) + 1 : b + 13), INK);
  for (let i = 0; i < 6; i++) dEnd[i] = addDecal('W' + pad(6 + i), INK);
  for (let i = 0; i < 2; i++) dFront[i] = addDecal('W' + pad(12 + i), INK);
  decalMesh.count = decalCount;
  drawAtlas();
  if (document.fonts && document.fonts.load) document.fonts.load('500 40px "DM Mono"').then(drawAtlas, () => {});

  /* ---------- cladding boards and deck ---------- */
  // kind 0 back wall, 1 front wall, 2 left end, 3 right end, 4 deck board, 5 deck edge
  const boards = [];
  const rb = mulberry(41);
  const boardColour = new THREE.Color();
  for (let b = 0; b < SLOTS; b++) for (let j = 0; j < 10; j++) boards.push({ kind: 0, slot: b, off: -0.54 + j * 0.12, h: H_BACK + 0.03 });
  for (const b of [0, 6]) for (let j = 0; j < 10; j++) boards.push({ kind: 1, slot: b, off: -0.54 + j * 0.12, h: H_FRONT + 0.03 });
  for (const kind of [2, 3]) for (let j = 0; j < 30; j++) { const z = -1.74 + j * 0.12; boards.push({ kind, slot: Math.floor(j / 10), off: z, h: H_BACK + (z + 1.8) * TAN + 0.022 }); }
  for (let j = 0; j < 8; j++) boards.push({ kind: 4, slot: j, off: 1.8 + 0.0625 + j * 0.125, h: 0.03 });
  for (let j = 0; j < 3; j++) boards.push({ kind: 5, slot: j, off: 0, h: 0.24 });
  // order of the zip around the walls: front left, front right, right end, back wall, left end
  {
    let n = 0;
    const by = (f) => boards.filter(f);
    by((o) => o.kind === 1 && o.slot === 0).forEach((o) => { o.order = n++; });
    by((o) => o.kind === 1 && o.slot === 6).forEach((o) => { o.order = n++; });
    by((o) => o.kind === 3).reverse().forEach((o) => { o.order = n++; });
    by((o) => o.kind === 0 && N22.includes(o.slot)).reverse().forEach((o) => { o.order = n++; });
    by((o) => o.kind === 2).forEach((o) => { o.order = n++; });
    boards.forEach((o, i) => {
      if (o.order === undefined) o.order = -1;
      const tone = tones[Math.floor(rb() * 3)];
      const k = o.kind >= 4 ? 0.9 + rb() * 0.06 : 0.96 + rb() * 0.08;
      boardColour.copy(tone).multiplyScalar(k);
      boardMesh.setColorAt(i, boardColour);
    });
  }
  boardMesh.count = boards.length;

  /* ---------- site ---------- */
  const groundGeo = new THREE.PlaneGeometry(80, 80, 96, 96).rotateX(-Math.PI / 2);
  { const p = groundGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i))); groundGeo.computeVertexNormals(); }
  const groundMat = patch(new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 1, metalness: 0 }), 'ground', null, 1, `
    {
      float pz = nfW.z - 1.8;
      float reach = max(pz, 0.0) * 0.8 + 0.4;
      float lat = 1.0 - smoothstep(-0.3 * reach, reach, abs(nfW.x) - 1.75);
      float pool = lat * smoothstep(-0.2, 0.9, pz) * exp(-max(pz, 0.0) / 2.8);
      vec2 hc = nfW.xz - vec2(0.0, 2.4);
      float far = smoothstep(46.0, 12.0, length(vViewPosition));
      float gn = nfN(nfW.xz * 0.55) * 0.5 + nfN(nfW.xz * 2.3 + 7.1) * 0.3 * far + nfN(nfW.xz * 11.0 + 3.3) * 0.2 * far + 0.25 * (1.0 - far);
      gl_FragColor.rgb *= 0.8 + 0.4 * gn;
      // contact shadow: the ground darkens under the cabin and a little way out from it
      vec2 aq = vec2(abs(nfW.x) - uAO.x, abs(nfW.z - (uAO.z - uAO.y) * 0.5) - (uAO.z + uAO.y) * 0.5);
      float ad = length(max(aq, 0.0)) + min(max(aq.x, aq.y), 0.0);
      gl_FragColor.rgb *= 1.0 - uAO.w * (1.0 - smoothstep(-0.4, 1.5, ad));
      gl_FragColor.rgb += uLampCol * uLamp * (pool * 0.06 + exp(-dot(hc, hc) / 26.0) * 0.0018);
    }`, `
    float nfH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float nfN(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(nfH(i), nfH(i + vec2(1.0, 0.0)), f.x), mix(nfH(i + vec2(0.0, 1.0)), nfH(i + vec2(1.0, 1.0)), f.x), f.y);
    }`);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // Two silhouettes: a slim spruce of five skirts and a broader pine of three. Each skirt is dark at its head and
  // lighter at its hem, so the tree reads in steps. They stand in three rings, and the fog steps them back.
  const PINES = 340;
  const skirt = (r, h, y, top) => {
    const g = new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y + h / 2, 0);
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.fill(lerp(1, top, (p.getY(i) - y) / h), i * 3, i * 3 + 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const trunk = (h) => tint(new THREE.CylinderGeometry(0.012, 0.022, h, 5, 1, true).translate(0, h / 2, 0), new THREE.Color('#3A2E25'));
  const pineGeos = [
    merge([trunk(0.2), ...[0, 1, 2, 3, 4].map((i) => skirt(0.15 * (1 - i * 0.165), 0.3 - i * 0.012, 0.13 + i * 0.152, 0.5))]),
    merge([trunk(0.34), ...[0, 1, 2].map((i) => skirt(0.19 * (1 - i * 0.26), 0.34, 0.27 + i * 0.2, 0.45))]),
  ];
  const pineMat = patch(new THREE.MeshStandardMaterial({ color: '#22352F', vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }), 'pine');
  const forests = pineGeos.map((g) => {
    const m = new THREE.InstancedMesh(g, pineMat, PINES);
    m.receiveShadow = true;   // they stand outside the shadow map, so they cast nothing into it
    m.frustumCulled = false;
    m.name = 'pines';
    m.count = 0;
    scene.add(m);
    return m;
  });
  {
    const r = mulberry(1907), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    // camera positions along the scroll path (landscape and portrait distances)
    const views = [];
    const stops = [[4, 9], [30, 15], [-60, 20], [-20, 21], [20, 15], [30, 24], [22, 19]];
    for (let i = 0; i < stops.length - 1; i++) for (let k = 0; k <= 6; k++) for (const far of [1, 1.35]) {
      const az = lerp(stops[i][0], stops[i + 1][0], k / 6) * D2R, d = lerp(stops[i][1], stops[i + 1][1], k / 6) * far;
      views.push([d * Math.sin(az), d * Math.cos(az), d]);
    }
    // near, middle and far ring: [from, to, share of the trees, shortest, tallest]
    const RINGS = [[10, 14.5, 0.1, 4, 6.5], [18, 25, 0.36, 5, 8.5], [30, 44, 0.54, 6.5, 11]];
    let n = 0, guard = 0;
    const limit = lite ? 150 : PINES;
    pick: while (n < limit && guard++ < 40000) {
      const pr = r();
      const ring = RINGS[pr < RINGS[0][2] ? 0 : pr < RINGS[0][2] + RINGS[1][2] ? 1 : 2];
      const rad = lerp(ring[0], ring[1], r()), a = r() * Math.PI * 2;
      const x = rad * Math.sin(a), z = rad * Math.cos(a);
      let deg = a / D2R; if (deg > 180) deg -= 360;
      // keep the low sun clear at both ends of the day
      if ((deg > -60 && deg < -14) || (deg > 26 && deg < 82)) continue;
      // nothing between a camera and the cabin
      for (const [cx, cz, d] of views) {
        const tx = x - cx, tz = z - cz, fx = -cx / d, fz = -cz / d;
        const along = tx * fx + tz * fz, side = Math.abs(tx * fz - tz * fx);
        if (along > -3 && along < d + 2 && side < 5.5 + Math.max(d - along, 0) * 0.62) continue pick;
      }
      const h = lerp(ring[3], ring[4], r()), w = h * (0.86 + 0.34 * r());
      const f = forests[r() < 0.62 ? 0 : 1];
      e.set((r() - 0.5) * 0.1, r() * Math.PI * 2, (r() - 0.5) * 0.1);
      m.compose(new THREE.Vector3(x, groundY(x, z) - 0.05, z), q.setFromEuler(e), new THREE.Vector3(w, h, w));
      f.setMatrixAt(f.count, m);
      f.setColorAt(f.count, c.setScalar(0.85 + r() * 0.8));
      f.count++;
      n++;
    }
  }

  // Sky dome: fog colour at the horizon, a deeper top, a soft sun glow, a little noise against banding.
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uDay: { value: 0 },
      uFog: { value: fogKeys }, uTop: { value: topKeys },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
      uScatter: U.scatter, uHorizon: U.horizon,
    },
    vertexShader: `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uDay; uniform vec3 uFog[3]; uniform vec3 uTop[3]; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uScatter; uniform vec3 uHorizon;
      varying vec3 vDir;
      ${NF_GLOW}
      void main() {
        vec3 d = normalize(vDir);
        float a = smoothstep(0.12, 0.32, uDay), b = smoothstep(0.72, 0.9, uDay);
        vec3 fogc = mix(mix(uFog[0], uFog[1], a), uFog[2], b);
        vec3 top = mix(mix(uTop[0], uTop[1], a), uTop[2], b);
        float h = max(d.y, 0.0);
        vec3 col = mix(fogc + uHorizon * nfGlow(d.y), top, 1.0 - exp(-h * 4.5));
        float warm = smoothstep(0.5, 0.74, uDay) * (1.0 - smoothstep(0.8, 0.95, uDay));
        col += vec3(0.5, 0.2, 0.06) * warm * exp(-pow((h - 0.1) / 0.11, 2.0)) * 0.55;
        float s = max(dot(d, uSunDir), 0.0);
        col += uScatter * s * s * exp(-h * 3.0);
        col += uSunCol * (pow(s, 10.0) * 0.06 + pow(s, 90.0) * 0.25) * smoothstep(0.0, 0.08, d.y + 0.02);
        col *= 1.0 + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5) / 255.0 * 0.6;
        gl_FragColor = vec4(max(col, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  /* ---------- light ---------- */
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  { const c = sun.shadow.camera; c.left = -12; c.right = 12; c.top = 12; c.bottom = -12; c.near = 20; c.far = 170; c.updateProjectionMatrix(); }
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.5;
  sun.target.position.set(0, 1, 0);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
  scene.add(hemi);
  const lampWorld = new THREE.Vector3(0, 2.1, 0.6);    // the warm light inside, behind the glazing

  /* ---------- poses ---------- */
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4();
  const P0 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Qt = new THREE.Quaternion(), Pd = new THREE.Vector3(), Qd = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const Q_FRONT = new THREE.Quaternion();
  const Q_BACK = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);
  const Q_LEFT = new THREE.Quaternion().setFromAxisAngle(Y, -Math.PI / 2);
  const Q_RIGHT = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2);
  const Q_FLAT = new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2);          // lying, plywood face up, top towards +z
  const Q_FLAT_BACK = Q_BACK.clone().multiply(Q_FLAT);                               // lying, top towards -z
  const Q_ROOF = new THREE.Quaternion().setFromAxisAngle(X, -8 * D2R);
  const Q_DECAL_IN = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);
  const Q_DECAL_UP = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);
  // boards lie with their length (local y) along x for the deck and its front edge, along z for its side edges
  const basis = (bx, by, bz) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...bx), new THREE.Vector3(...by), new THREE.Vector3(...bz)));
  const Q_DECK = basis([0, 0, 1], [1, 0, 0], [0, 1, 0]);
  const Q_EDGE = basis([0, 1, 0], [-1, 0, 0], [0, 0, 1]);
  const Q_SIDE = basis([0, 1, 0], [0, 0, 1], [1, 0, 0]);

  const gapW = new Float32Array(SLOTS), slotX = new Float32Array(SLOTS), slotIn = new Float32Array(SLOTS);
  function layout(size) {
    let len = 0;
    for (let b = 0; b < SLOTS; b++) {
      let p = 1;
      if (b === 3) p = clamp01(size);
      else if (b === 4) p = clamp01((size - 1) * 1.5);
      else if (b === 5) p = clamp01((size - 1) * 1.5 - 0.5);
      gapW[b] = BAY * clamp01(p * 1.7);
      slotIn[b] = clamp01((p - 0.3) / 0.7);
      len += gapW[b];
    }
    let x = -len / 2;
    for (let b = 0; b < SLOTS; b++) { slotX[b] = x + gapW[b] / 2; x += gapW[b]; }
    return len;
  }
  const grow = (q) => clamp01(q * 4);
  const arrive = (q) => 1 - Math.pow(1 - q, 3);

  // Blend the pose in (P, Q) with the stack pose in (P0, Q0).
  function raiseBlend(rt, delay, arc, dur = 0.9, over = 0.036) {
    const p = clamp01((rt - delay) / dur);
    if (p >= 1) return 1;
    const e = seat(p, over), a = Math.min(e, 1);
    P.sub(P0).multiplyScalar(e).add(P0);
    P.y += Math.sin(Math.PI * a) * arc;
    Qt.copy(Q0).slerp(Q, a);
    Q.copy(Qt);
    return a;
  }
  function put(mesh, i) { M.compose(P, Q, S); mesh.setMatrixAt(i, M); }
  function putDecal(i, lx, ly, lz, q) {
    Pd.set(lx * S.x, ly * S.y, lz * S.z).applyQuaternion(Q).add(P);
    Qd.copy(Q).multiply(q);
    M.compose(Pd, Qd, S);
    decalMesh.setMatrixAt(i, M);
  }
  // wall stack: two columns of eight, first-raised on top
  function wallStack(j, h, back, lift) {
    const col = j % 2, level = 7 - (j >> 1);
    P0.set(col ? -0.95 : -2.25, Y_HEAD + lift + 0.08 + level * 0.165, back ? h / 2 : -h / 2);
    Q0.copy(back ? Q_FLAT_BACK : Q_FLAT);
  }
  // the wall and roof stacks rise a little so the floor can tile under them, then rest on it
  const stackLift = (rt) => 0.42 * sstep(0.22, 0.55, rt) - 0.2 * sstep(0.78, 1.15, rt);
  const floorDeal = { 0: [0, 4], 6: [1, 3], 1: [2, 2], 3: [3, 1], 2: [4, 0] };   // slot: [order, level in stack]

  const anchors = { roof: new THREE.Vector3(), cladding: new THREE.Vector3(), wall: new THREE.Vector3(), glazing: new THREE.Vector3(), floor: new THREE.Vector3(), screws: new THREE.Vector3() };

  function updateParts(st) {
    const rt = st.raise, T = st.explode;
    const len = layout(st.bays), half = len / 2;
    fitHalf = half;
    const raising = rt < raiseEnd;
    const sl = stackLift(rt);
    const gL = inOut(clamp01(T / 0.45)), gR = inOut(clamp01(T / 0.42)), gC = inOut(clamp01((T - 0.12) / 0.42));
    const gW = inOut(clamp01((T - 0.24) / 0.42)), gG = inOut(clamp01((T - 0.36) / 0.42)), gS = inOut(clamp01((T - 0.5) / 0.5));
    const lift = 1.3 * gL;
    // the part numbers show while the parts are parts: in the raise and the exploded view
    const da = Math.max(1 - sstep(2.9, 3.5, rt), sstep(0.02, 0.2, T));
    decalMat.opacity = da;
    decalMesh.visible = da > 0.01;
    U.ao.value.set(half + 0.05, 1.8, lerp(1.8, 2.82, sstep(2.95, 3.4, rt)), 0.5 * (1 - 0.5 * gL));
    const boardW = low ? 0.1204 : 0.115;   // at phone size the 5 mm gaps would shimmer, so the boards close up
    const deckW = low ? 0.1254 : 0.118;
    const spreadW = 1 + 0.1 * gW, spreadR = 1 + 0.1 * gR, spreadG = 1 + 0.1 * gG;

    // floor cassettes
    for (let b = 0; b < SLOTS; b++) {
      const q = slotIn[b], g = grow(q);
      P.set(slotX[b], Y_HEAD + 0.11 + lift - (1 - arrive(q)) * 0.3, 0);
      Q.identity();
      S.set((gapW[b] / BAY) * g, g, g);
      if (raising && floorDeal[b]) {
        P0.set(0.45, Y_HEAD + 0.11 + floorDeal[b][1] * 0.225, 0); Q0.identity();
        raiseBlend(rt, 0.4 + floorDeal[b][0] * 0.06, 0.1);
      }
      put(floorMesh, b);
      putDecal(dFloor[b], 0, 0.1105, 1.5, Q_DECAL_UP);
    }

    // back wall
    for (let b = 0, i = 0; b < SLOTS; b++) {
      const q = slotIn[b], g = grow(q);
      P.set(slotX[b] * spreadW, Y_WALL + lift, -1.72 - 0.9 * gW - (1 - arrive(q)) * 0.9);
      Q.copy(Q_BACK);
      S.set((gapW[b] / BAY) * g, g, g);
      if (N22.includes(b)) {
        if (raising) { wallStack(i, H_BACK, true, sl); raiseBlend(rt, 0.8 + i * 0.07, 0.6); }
        i++;
      }
      put(backMesh, b);
      putDecal(dBack[b], 0, 1.34, -0.0805, Q_DECAL_IN);
    }

    // end walls
    for (let k = 0; k < 6; k++) {
      const left = k < 3, i = k % 3, m = endMeshes[k];
      P.set((left ? -1 : 1) * (half - 0.08 + 0.9 * gW), Y_WALL + lift, endZ[i] * spreadW);
      Q.copy(left ? Q_LEFT : Q_RIGHT);
      S.setScalar(1);
      if (raising) { wallStack(5 + k, H_BACK + 0.25, false, sl); raiseBlend(rt, 1.2 + k * 0.07, 0.6); }
      m.position.copy(P); m.quaternion.copy(Q);
      putDecal(dEnd[k], 0, 1.34, -0.0805, Q_DECAL_IN);
    }

    // front wall: two solid panels, then the glazed frames
    for (let k = 0; k < 2; k++) {
      const b = k ? 6 : 0;
      P.set(slotX[b] * spreadW, Y_WALL + lift, 1.72 + 0.9 * gW);
      Q.copy(Q_FRONT);
      S.setScalar(1);
      if (raising) { wallStack(11 + k, H_FRONT, false, sl); raiseBlend(rt, 1.4 + k * 0.07, 0.6); }
      put(frontMesh, k);
      putDecal(dFront[k], 0, 1.34, -0.0805, Q_DECAL_IN);
    }
    for (let b = 1; b <= 5; b++) {
      const q = slotIn[b], g = grow(q);
      P.set(slotX[b] * spreadG, Y_WALL + lift, 1.72 + 1.4 * gG + (1 - arrive(q)) * 0.9);
      Q.copy(Q_FRONT);
      S.set((gapW[b] / BAY) * g, g, g);
      if (raising && b <= 3) { wallStack(12 + b, H_FRONT, false, sl); raiseBlend(rt, 1.56 + (b - 1) * 0.07, 0.6); }
      put(frameMesh, b - 1);
      put(glassMesh, b - 1);
      if (b === 2) { Pd.set(-0.555 * S.x, 1.08 * S.y, 0.08 * S.z).applyQuaternion(Q).add(P); handle.position.copy(Pd); handle.quaternion.copy(Q); handle.scale.copy(S); }
      if (b === 2) anchors.glazing.set(P.x + 0.3, P.y + 2.0, P.z);
    }

    // roof cassettes
    const roofY = Y_WALL + H_BACK + 2.025 * TAN + 0.13 * Math.cos(8 * D2R);
    for (let b = 0, i = 0; b < SLOTS; b++) {
      const q = slotIn[b], g = grow(q);
      const wide = b === 0 || b === 6 ? 0.15 : 0;
      P.set(slotX[b] * spreadR + (b === 0 ? -0.075 : b === 6 ? 0.075 : 0), roofY + lift + 1.6 * gR + (1 - arrive(q)) * 1.1, 0.225 - 0.13 * Math.sin(8 * D2R));
      Q.copy(Q_ROOF);
      S.set(((gapW[b] + wide) / BAY) * g, g, g);
      if (N22.includes(b)) {
        if (raising) {
          P0.set(1.8, Y_HEAD + sl + 0.13 + (4 - i) * 0.265, 0); Q0.identity();
          const a = raiseBlend(rt, 1.9 + i * 0.07, 1.4, 0.9, 0.05);
          // the back edge lands first, then the front comes down
          if (a < 1) { Qt.setFromAxisAngle(X, -9 * D2R * Math.sin(Math.PI * a)); Q.multiply(Qt); }
        }
        i++;
      }
      put(roofMesh, b);
      putDecal(dRoof[b], 0, 0.1305, ROOF_LEN / 2 - 0.42, Q_DECAL_UP);
      if (b === 3) anchors.roof.set(P.x, P.y + 0.13, P.z + 1.1);
    }

    // cladding boards and deck
    for (let i = 0; i < boards.length; i++) {
      const o = boards[i];
      Q.identity();
      let on = 1;
      if (o.kind < 2) {
        const b = o.slot, q = slotIn[b], sx = gapW[b] / BAY, sign = o.kind ? 1 : -1;
        on = grow(q);
        P.set(slotX[b] * spreadW + o.off * sx, Y_WALL - 0.03 + o.h / 2 + lift, sign * (1.79 + 0.9 * gW + 0.5 * gC + (1 - arrive(q)) * 0.9));
        S.set(boardW * sx * on, o.h * on, 0.02 * on);
      } else if (o.kind < 4) {
        const sign = o.kind === 2 ? -1 : 1;
        P.set(sign * (half - 0.01 + 0.9 * gW + 0.5 * gC), Y_WALL - 0.03 + o.h / 2 + lift, o.off + endZ[o.slot] * (spreadW - 1));
        Q.copy(Q_LEFT);
        S.set(boardW, o.h, 0.02);
      } else if (o.kind === 4) {
        P.set(0, 0.335 + lift - 0.5 * gG, o.off + 2.2 * gG);
        Q.copy(Q_DECK);
        S.set(deckW, len, 0.03);
      } else {
        if (o.slot === 0) { P.set(0, 0.2, 2.81); Q.copy(Q_EDGE); S.set(0.24, len + 0.04, 0.02); }
        else { P.set((o.slot === 1 ? -1 : 1) * (half + 0.01), 0.2, 2.3); Q.copy(Q_SIDE); S.set(0.24, 1.0, 0.02); }
        P.y += lift - 0.5 * gG; P.z += 2.2 * gG;
      }
      if (raising && o.order >= 0 || raising && o.kind >= 4) {
        const start = o.kind >= 4 ? 2.95 + (o.kind === 4 ? o.slot * 0.035 : 0) : 2.2 + o.order * 0.006;
        const p = clamp01((rt - start) / 0.32);
        if (p <= 0) on = 0;
        else { const e = expoOut(p); P.y += 0.15 * (1 - e); if (o.kind < 4) { const k = 0.3 + 0.7 * e; P.y += o.h * (1 - k) * 0.5; S.y *= k; } }
      }
      if (on <= 0) S.setScalar(0);
      put(boardMesh, i);
    }
    anchors.cladding.set(-(half + 0.9 * gW + 0.5 * gC), Y_WALL + 2.05 + lift, 0.5);
    anchors.wall.set(half - 0.16 + 0.9 * gW, Y_WALL + 1.75 + lift, -0.35);
    anchors.floor.set(slotX[1], Y_HEAD + 0.22 + lift, 1.75);

    // ground screws: two rows under the long walls
    const s = st.bays, a = half - 0.12;
    for (let row = 0; row < 2; row++) {
      for (let id = 0; id < 5; id++) {
        let f = 0, on = 1;
        if (id === 0) f = -1;
        else if (id === 2) f = 1;
        else if (id === 1) f = s <= 1 ? lerp(0, -1 / 3, s) : lerp(-1 / 3, -0.5, s - 1);
        else if (id === 3) { f = s <= 1 ? 1 / 3 : lerp(1 / 3, 0, s - 1); on = clamp01(s * 1.4); }
        else { f = 0.5; on = clamp01((s - 1) * 1.4); }
        const up = arrive(on);
        P.set(f * a, Y_HEAD + lift - 0.6 * gS - (1 - up) * 0.4, row ? 1.72 : -1.72);
        Q.setFromAxisAngle(Y, gS * Math.PI * 3 + (1 - up) * 4);
        S.setScalar(grow(on));
        put(screwMesh, row * 5 + id);
        if (row === 1 && id === 1) anchors.screws.set(P.x, P.y - 0.3, P.z);
      }
    }

    for (const m of [floorMesh, backMesh, frontMesh, frameMesh, glassMesh, roofMesh, boardMesh, screwMesh, decalMesh]) m.instanceMatrix.needsUpdate = true;
    lampWorld.y = 2.1 + lift;

    // inside: the bench unfolds from the floor and the lamp drops from the roof once the roof is on
    const fold = raising ? expoOut(clamp01((rt - 2.75) / 0.5)) : 1;
    bench.position.set(-0.85, Y_WALL + lift, -1.3);
    bench.scale.set(1, Math.max(fold, 0.001), 1);
    lamp.position.set(0.25, Y_WALL + H_BACK + 2.2 * TAN - 0.01 + lift + 1.6 * gR, 0.4);
    lamp.scale.set(1, Math.max(fold, 0.001), 1);
    bench.visible = lamp.visible = fold > 0;
  }

  /* ---------- per-frame light and sky ---------- */
  const sunDir = new THREE.Vector3(), cTmp = new THREE.Color(), cSun = new THREE.Color(), cSky = new THREE.Color();
  let bloomAmount = 0;
  function updateLight(st) {
    const day = st.day;
    const a = sstep(0.12, 0.32, day), b = sstep(0.72, 0.9, day);
    U.fogCol.value.copy(fogKeys[0]).lerp(fogKeys[1], a).lerp(fogKeys[2], b);
    renderer.toneMappingExposure = lerp(lerp(EXPO[0], EXPO[1], a), EXPO[2], b);
    skyMat.uniforms.uDay.value = day;

    let el = day <= 0.4 ? 12 + 26 * Math.sin((Math.PI / 2) * (day / 0.4)) : 4 + 34 * Math.cos((Math.PI / 2) * ((day - 0.4) / 0.6));
    el -= 6 * (1 - st.sunLift) * (1 - sstep(0, 0.1, day));
    const az = (day < 0.36 ? lerp(-38, -24, day / 0.36) : lerp(-24, 70, (day - 0.36) / 0.64)) * D2R;   // from camera-left at dawn, round the front, to the right at dusk
    sunDir.set(Math.sin(az) * Math.cos(el * D2R), Math.sin(el * D2R), Math.cos(az) * Math.cos(el * D2R));
    // the sun fades on the same curve as the ground and the sky turn to dusk, so the cabin never darkens ahead of its site
    const intensity = (day <= 0.4 ? lerp(2.2, 3.0, day / 0.4) : lerp(3.0, 2.2, sstep(0.4, 0.72, day))) * (1 - b);
    cSun.copy(sunKeys[0]).lerp(sunKeys[1], sstep(0, 0.4, day)).lerp(sunKeys[2], b * b * b);   // the light only reddens once the ground has gone dark with it
    sun.color.copy(cSun);
    sun.intensity = intensity;
    sun.position.copy(sunDir).multiplyScalar(90).add(sun.target.position);

    const hi = lerp(lerp(0.5, 1.0, a), 0.25, b);
    cSky.copy(hemiSky[0]).lerp(hemiSky[1], a).lerp(hemiSky[2], b);
    hemi.color.copy(cSky);
    hemi.groundColor.copy(hemiGnd[0]).lerp(hemiGnd[1], a).lerp(hemiGnd[2], b);
    hemi.intensity = hi;

    // Flat, sunlit ground reflects exactly the fog colour, so the site runs into the page.
    const sinEl = Math.sin(el * D2R);
    const f = U.fogCol.value;
    groundMat.color.setRGB(
      (f.r * Math.PI) / (intensity * sinEl * cSun.r + hi * cSky.r),
      (f.g * Math.PI) / (intensity * sinEl * cSun.g + hi * cSky.g),
      (f.b * Math.PI) / (intensity * sinEl * cSun.b + hi * cSky.b));

    const glow = sstep(0.8, 0.95, day);
    const g = glassMat.uniforms;
    g.uSkyH.value.copy(U.fogCol.value);
    g.uSkyT.value.copy(topKeys[0]).lerp(topKeys[1], a).lerp(topKeys[2], b);
    g.uSunDir.value.copy(sunDir);
    g.uSunCol.value.copy(cSun).multiplyScalar(intensity);
    g.uGlow.value = 2.5 * glow;
    g.uGlint.value = st.raise < raiseEnd ? (st.raise - 1.5) / 0.9 : -1;
    U.lamp.value = 9 * glow;
    U.lampW.value.copy(lampWorld);
    U.sunDir.value.copy(sunDir);
    U.horizon.value.copy(horizonKeys[0]).lerp(horizonKeys[1], a).lerp(horizonKeys[2], b);
    U.sweep.value.x = st.raise >= raiseEnd ? 1 : inOut(clamp01((st.raise - 2.15) / 1.0));
    bulbMat.color.setRGB(0.3, 0.3, 0.29).lerp(cTmp.set('#FFB25C').multiplyScalar(7), glow);
    const fl = 0.2126 * f.r + 0.7152 * f.g + 0.0722 * f.b;
    U.scatter.value.copy(cSun).multiplyScalar(fl * 3.5 * (1 - sstep(0.05, 0.3, day)));
    U.mist.value = lerp(lerp(0.85, 0.7, a), 0.85, b);
    skyMat.uniforms.uSunDir.value.copy(sunDir);
    skyMat.uniforms.uSunCol.value.copy(cSun).multiplyScalar(intensity);
    bloomAmount = sstep(0.8, 0.9, day);
  }

  /* ---------- camera ---------- */
  const cam = { az: 29, el: 14, dist: 15, ty: 1.3, sx: 0, sy: 0 };
  const ptr = { x: 0, y: 0 };
  let camReady = false, W = 1, H = 1, portrait = false, fitHalf = 3;
  const V = new THREE.Vector3();
  function updateCamera(st, dt, time) {
    const t = st.cam;
    const k = camReady ? 1 - Math.pow(1 - 0.08, dt * 60) : 1;
    camReady = true;
    for (const key in cam) cam[key] += (t[key] - cam[key]) * k;
    ptr.x += (st.pointer.x - ptr.x) * k * 0.6;
    ptr.y += (st.pointer.y - ptr.y) * k * 0.6;
    const az = (cam.az + 1.2 * ptr.x + 1.5 * Math.sin((time * Math.PI * 2) / 14) * st.idle) * D2R;
    const el = (cam.el - 0.6 * ptr.y) * D2R;
    // further back on narrow screens: 1.35 in portrait, a little on landscape screens narrower than 16:10
    const d = cam.dist * (portrait ? 1.35 : Math.min(Math.max(Math.pow(1.6 / camera.aspect, 0.8), 1), 1.3));
    camera.position.set(d * Math.sin(az) * Math.cos(el), cam.ty + d * Math.sin(el), d * Math.cos(az) * Math.cos(el));
    camera.lookAt(0, cam.ty, 0);
    camera.fov = 32;
    if (portrait) {
      // the view opens just enough to keep the whole cabin inside the width
      camera.updateMatrixWorld();
      const T = st.explode, hx = fitHalf + 0.16 + 1.2 * T;
      let reach = 0;
      for (let i = 0; i < 8; i++) {
        V.set(i & 1 ? hx : -hx, i & 2 ? 3.2 + 2.4 * T : 0, i & 4 ? 2.9 + 1.6 * T : -2 - 1.4 * T).applyMatrix4(camera.matrixWorldInverse);
        reach = Math.max(reach, Math.abs(V.x) / Math.max(-V.z, 1));
      }
      camera.fov = Math.min(Math.max((2 * Math.atan((reach * 1.03) / camera.aspect)) / D2R, 24), 58);
    }
    camera.setViewOffset(W, H, -cam.sx * W, -cam.sy * H, W, H);
    sky.position.copy(camera.position);
    camera.updateMatrixWorld();
    U.lampPos.value.copy(lampWorld).applyMatrix4(camera.matrixWorldInverse);
  }

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    W = w; H = h;
    portrait = w / h < 1;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(Math.round(w * dpr), Math.round(h * dpr));
    dirty = true;
  }

  /* ---------- bloom (desktop tier, dusk only) ---------- */
  let composer = null, bloom = null, bloomReady = false, bloomAsked = false;
  async function loadBloom() {
    if (bloomAsked || low) return;
    bloomAsked = true;
    try {
      const [a, b, c, d] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/OutputPass.js'),
      ]);
      if (low || disposed) return;
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
      composer = new a.EffectComposer(renderer, target);
      composer.addPass(new b.RenderPass(scene, camera));
      bloom = new c.UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.35, 0.6, 0.9);
      composer.addPass(bloom);
      composer.addPass(new d.OutputPass());
      // build the off-screen shader variants in the background, so the switch at dusk does not hitch
      const quads = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
      tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
      for (const m of [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial]) if (m) quads.add(new THREE.Mesh(tri, m));
      renderer.setRenderTarget(target);
      const done = Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(quads, flat)]);
      renderer.setRenderTarget(null);
      await done;
      tri.dispose();
      bloomReady = true;
    } catch (e) {
      composer = null;
    }
  }

  /* ---------- frame ---------- */
  let dirty = true, disposed = false;
  const last = { raise: -1, explode: -1, bays: -1, day: -1, sunLift: -1 };
  function render(st, dt, time) {
    if (disposed) return;
    const moved = st.raise !== last.raise || st.explode !== last.explode || st.bays !== last.bays;
    const lit = st.day !== last.day || st.sunLift !== last.sunLift || st.raise !== last.raise;
    if (moved || dirty) updateParts(st);
    if (lit || dirty) updateLight(st);
    if (moved || lit || dirty) renderer.shadowMap.needsUpdate = true;
    last.raise = st.raise; last.explode = st.explode; last.bays = st.bays; last.day = st.day; last.sunLift = st.sunLift;
    dirty = false;
    updateCamera(st, dt, time);
    renderer.info.reset();
    if (composer && bloomReady && !low && bloomAmount > 0) {
      bloom.strength = 0.35 * bloomAmount;
      composer.render(dt);
    } else {
      renderer.render(scene, camera);
    }
  }

  // builds the shaders off the main thread where the browser can, so the first frame does not stall the page
  function prepare(st) {
    updateParts(st);
    updateLight(st);
    updateCamera(st, 0, 0);
    return renderer.compileAsync(scene, camera);
  }

  const v = new THREE.Vector3();
  function project(name, out) {
    v.copy(anchors[name]).project(camera);
    out.x = (v.x * 0.5 + 0.5) * W;
    out.y = (-v.y * 0.5 + 0.5) * H;
    return out;
  }

  function setLow() {
    low = true;
    maxDpr = Math.min(maxDpr, 1.5);
    forests.forEach((f) => { f.count = Math.min(f.count, 75); });
    sun.shadow.mapSize.setScalar(1024);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    resize();
  }

  function onContextLost(e) { e.preventDefault(); if (onLost) onLost(); }
  canvas.addEventListener('webglcontextlost', onContextLost);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  function dispose() {
    disposed = true;
    ro.disconnect();
    canvas.removeEventListener('webglcontextlost', onContextLost);
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    [timber, plain, bulbMat, screwMat, glassMat, decalMat, groundMat, pineMat, skyMat].forEach((m) => m.dispose());
    grain.dispose(); grainBump.dispose(); atlas.dispose();
    if (composer) composer.dispose();
    renderer.dispose();
  }

  return {
    render, prepare, resize, project, setLow, loadBloom, dispose,
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dpr: renderer.getPixelRatio(), bloom: !!(composer && bloomReady) }),
  };
}
