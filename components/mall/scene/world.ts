// The well itself: daylight worked out in advance, live water, mist, leaves and reflections on top.
import * as THREE from 'three';
import { TAU, FALL, FR, PLINTH, SHOP_U, V, P, h, poolR, clamp } from './core';
export const U = {
  time: { value: 0 },
  expo: { value: 1 },
  env: { value: null },
  sway: { value: 1 },
  eye: { value: new THREE.Vector3() },
  noise: { value: null },
  night: { value: 0 },
  wet: { value: 0 },
  haze: { value: 0 },
  gold: { value: 0 },
  /** The ceiling of the cave as a picture (cave.js). */
  worms: { value: null },
  /** Per shop: where it is, its walls, its light, and how far its lights have come on (rooms.ts). */
  shopAt: { value: [] },
  shopWall: { value: [] },
  shopLight: { value: [] },
  wake: { value: [0, 0, 0, 0, 0, 0, 0] },
  /** How high the light has climbed when the last stop is lit. */
  rise: { value: 0 },
  /** Water on your eyes after the waterfall. */
  drops: { value: 0 },
  /** Where a touch in the cave started, and how long ago. */
  flare: { value: new THREE.Vector4(0, 0, 0, 99) },
  /** Where you last touched a wall, a plant or the water, and how many seconds ago. */
  touch: { value: new THREE.Vector4(0, 0, 0, 99) },
};
export const FINISH = /* glsl */ `
  uniform float expo, night, haze, gold; uniform vec3 eye;
  vec3 mist(vec3 c, vec3 p) {
    float d = distance(p, eye), up = clamp(mix(p.y, eye.y, .35) / 34., 0., 1.);
    vec3 air = mix(vec3(.034,.045,.042) + vec3(.10,.12,.115) * haze, vec3(.70,.80,.80), up*up*.85 + up*.06); air = mix(air * mix(vec3(1.), vec3(1.25,.98,.62), gold), mix(vec3(.004,.013,.018), vec3(.030,.066,.105), up), night);
    float a = 1. - exp(-max(d - 2., 0.) * mix(.0075, .017, up) * (1. + haze * 2.6)); return mix(c, air, a * .92 * mix(1., .52, smoothstep(12., 27., eye.y)));
  }
  vec3 film(vec3 x) { x *= expo; x = max(x, 0.); vec3 y = (x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); y = clamp(y,0.,1.); float l = dot(y, vec3(.3,.59,.11)); y = mix(vec3(l), y, 1.06); return pow(y, vec3(1./2.2)); }`;
const TYPES = {
  float32: Float32Array,
  int8: Int8Array,
  uint16: Uint16Array,
  uint8: Uint8Array,
  uint32: Uint32Array,
  int16: Int16Array,
};
export const view = (buf, [o, n, t]) => new TYPES[t](buf, o, n);
let base = '/';
/** Browsers keep these files for a week. Raise this when they change, so nobody gets half of an older building. */
const EDITION = '?v=2';
/** The folder the scene's own files are served from. */
export const setBase = (path) => {
  base = path.replace(/\/?$/, '/');
};
const get = async (f) => {
  const res = await fetch(base + f + EDITION);
  if (!res.ok) throw new Error(`${f}: ${res.status}`);
  return res;
};
export const load = {
  /** Geometry is stored gzipped: our host sends binary files as they are. */
  bin: async (f) => {
    const raw = await (await get(f + '.gz')).arrayBuffer();
    const head = new Uint8Array(raw, 0, 2);
    if (head[0] !== 0x1f || head[1] !== 0x8b) return raw; // the host already unpacked it on the way
    return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  },
  json: async (f) => (await get(f)).json(),
  tex: (f) => new THREE.TextureLoader().loadAsync(base + f + EDITION),
};
const prep = (t, wrap, aniso = 4) => {
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.anisotropy = aniso;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
};
const COS = Math.cos(FALL).toFixed(5),
  SIN = Math.sin(FALL).toFixed(5),
  /** The lamp over the cave's own product. */
  LAMP = V(PLINTH[0] * 0.93, PLINTH[1] * 0.93, 2.02)
    .toArray()
    .map((n) => n.toFixed(3))
    .join(',');
const TILE = {
  board: ['t_board', 2.4],
  floor: ['t_floor', 4],
  paving: ['t_paving', 5.2],
  wood: ['t_wood', 2],
  rock: ['t_rock', 2],
};
const FLAT = {
  black: [0.012, 0.013, 0.015],
  bronze: [0.16, 0.075, 0.035],
  soil: [0.013, 0.011, 0.007],
  warm: [1, 0.72, 0.42],
  plaster: [0.78, 0.71, 0.6],
  deck: [0.28, 0.37, 0.34],
};
const VERT = /* glsl */ `attribute vec2 uv0; attribute vec2 uv1; uniform vec4 shopAt[7]; flat varying float vR; varying vec3 vS; varying vec2 vA, vB; varying vec3 vP, vN; void main(){ vA = uv0; vB = uv1; vP = position; vN = normal; vR = -1.; vS = vec3(0.); float nearest = 4.2; for (int i = 0; i < 7; i++) { vec4 q = shopAt[i]; vec3 s = vec3(position.x * q.y + position.z * q.x, position.y - q.z, position.x * q.x - position.z * q.y - 13.7); if (s.z > -.9 && s.z < 7. && abs(s.x) < nearest && s.y > -.5 && s.y < 3.9) { nearest = abs(s.x); vR = float(i); vS = s; } } gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
function noiseTex() {
  const n = 256,
    d = new Uint8Array(n * n * 4),
    g = [];
  let s = 7;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let o = 0; o < 6; o++) g.push(Array.from({ length: 4 }, () => Float32Array.from({ length: (4 << o) ** 2 }, R)));
  const f = (o, c, x, y) => {
    const m = 4 << o,
      X = x * m,
      Y = y * m,
      i = Math.floor(X),
      j = Math.floor(Y);
    let u = X - i,
      v = Y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const q = (a, b) => g[o][c][((b + m) % m) * m + ((a + m) % m)];
    return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      for (let c = 0; c < 4; c++) {
        let v = 0,
          a = 0.5;
        for (let o = 0; o < 6; o++, a *= 0.55) v += a * f(o, c, x / n, y / n);
        d[(y * n + x) * 4 + c] = clamp((v / 1.08 - 0.5) * 1.5 + 0.5, 0, 1) * 255;
      }
  const t = new THREE.DataTexture(d, n, n);
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  return prep(t, THREE.RepeatWrapping, 1);
}
/** Reflections come from one picture of the hall taken at the start, corrected for where you stand. */
export const REFLECT = /* glsl */ `uniform samplerCube env;
  vec3 hall(vec3 p, vec3 d, float blur) { // walls are a cylinder, the top is the sky
    float a = dot(d.xz,d.xz), b = dot(p.xz,d.xz), c = dot(p.xz,p.xz) - 104.; float t = (-b + sqrt(max(b*b - a*c, 0.))) / max(a, 1e-4); if (d.y > 0.) t = min(t, (34. - p.y) / max(d.y, 1e-3)); vec3 q = p + d * t - vec3(0., 1.6, 0.); return pow(textureCube(env, vec3(q.x, q.y, q.z), blur).rgb, vec3(2.2)); }`;
/** The walls of each shop: x across, y up, z into the room. */
const ROOM = /* glsl */ `uniform float wake[7], shopWall[7]; uniform vec3 shopLight[7]; flat varying float vR; varying vec3 vS;
  float rnd(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  void wall(int kind, vec2 q, float w, inout vec3 al, inout vec3 glow, inout float shine) {
    float g = dot(al, vec3(.35,.5,.15));
    if (kind == 1) { // dark fins with light between them
      float f = fract(q.x / .19), id = floor(q.x / .19), gap = smoothstep(.10, .03, abs(f - .5)); al = vec3(.030,.034,.045) * (.55 + .9 * abs(f - .5) * 2.) * (.6 + 2. * g);
      float lit = step(.62, rnd(vec2(id, 3.))), run = pow(.5 + .5 * sin(time * .9 - id * .55), 4.); glow += gap * lit * mix(vec3(1.7,.8,.32), vec3(.38,.8,1.9), step(.5, rnd(vec2(id, 7.)))) * (.35 + 1.3 * run) * w;
    } else if (kind == 2) { // brick, with embers low down
      vec2 b = vec2(q.x / .27, q.y / .088); b.x += .5 * mod(floor(b.y), 2.); vec2 f = fract(b), id = floor(b); float m = smoothstep(.0,.05,f.x) * smoothstep(1.,.95,f.x) * smoothstep(.0,.13,f.y) * smoothstep(1.,.87,f.y);
      al = mix(vec3(.035,.026,.022), mix(vec3(.11,.045,.030), vec3(.21,.095,.062), rnd(id)) * (.7 + .8 * texture2D(noise, q * .7).r), m); float fl = .8 + .2 * sin(time * 7. + sin(time * 3.1) * 2.); glow += al * vec3(4.2,1.5,.5) * exp(-q.y * 1.1) * fl * w;
    } else if (kind == 3) { // soft green panels
      vec2 b = fract(vec2(q.x / .62, q.y / .62)) - .5; float r = length(max(abs(b) - .30, 0.)); float pillow = smoothstep(.20, .02, r); al = mix(vec3(.040,.055,.032), vec3(.15,.215,.115), pillow) * (.8 + .4 * texture2D(noise, q * 1.7).g); shine = .0;
    } else if (kind == 4) { // fluted blush plaster
      float f = fract(q.x / .115) - .5; al = vec3(.50,.285,.235) * (.45 + 1.0 * sqrt(max(0., 1. - f * f * 3.6))) * (.9 + .2 * texture2D(noise, q * .5).r); glow += vec3(1.,.62,.5) * smoothstep(.06, .0, abs(q.y - 2.42)) * .9 * w;
    } else if (kind == 5) { // handmade tiles, no two the same
      vec2 b = q / .125, f = fract(b), id = floor(b); float m = smoothstep(.0,.06,f.x) * smoothstep(1.,.94,f.x) * smoothstep(.0,.06,f.y) * smoothstep(1.,.94,f.y), r = rnd(id);
      al = mix(vec3(.30,.28,.24), mix(vec3(.018,.10,.105), vec3(.10,.27,.25), r * r) , m); shine = m * (.35 + .9 * rnd(id + 9.));
    } else if (kind == 6) { // night blue with the rings of the well drawn in brass
      float d = length(q - vec2(.0, 3.4)); float l = fract(d / .23); al = vec3(.016,.030,.052) * (.8 + .5 * texture2D(noise, q * .4).r); float br = smoothstep(.055, .03, abs(l - .5)); al = mix(al, vec3(.45,.26,.09), br); glow += br * vec3(1.1,.6,.2) * (.18 + pow(.5 + .5 * sin(d * 3.2 - time * .8), 6.) * .9) * w; shine = br;
    } else if (kind == 7) { // clay, with lines that climb
      float s = q.y - .55 - (q.x + 2.6) * .30; float l = abs(fract(s / .3) - .5); al = mix(vec3(.30,.105,.060), vec3(.38,.16,.09), texture2D(noise, q * .6).r); al *= .7 + .6 * smoothstep(.0,.12,l); glow += vec3(1.3,.5,.18) * smoothstep(.03,.0,l) * .5 * w;
    } else if (kind == 8) { // patched panels
      vec2 b = q / vec2(.46,.46), id = floor(b), f = fract(b); float r = rnd(id), m = smoothstep(.0,.03,f.x) * smoothstep(1.,.97,f.x) * smoothstep(.0,.03,f.y) * smoothstep(1.,.97,f.y); al = (r < .33 ? vec3(.21,.085,.13) : r < .66 ? vec3(.34,.20,.07) : vec3(.09,.13,.20)) * (.5 + 1.6 * g) * mix(.3, 1., m);
    }
  }`;
/** Vines drawn into the wall of the ramp. They light up as you come near and go out behind you. */
const VINES = /* glsl */ `uniform vec4 touch;
  float wave(vec3 p) { float d = distance(p, touch.xyz), k = d - touch.w * 4.2; return (smoothstep(1.6, 0., abs(k)) + .55 * smoothstep(0., 1.4, -k)) * smoothstep(4.2, 1.6, touch.w); }
  float climb(float u) { if (u < .37) return 4.4 * (.55 * u / .37 + .45 * smoothstep(0., .37, u)); return 4.4 + 4.4 * (u - .37); }
  float leafShape(vec2 p, float l, float w) { float t = clamp(p.x / l, 0., 1.); float half_ = w * sin(3.1416 * pow(t, .72)) ; float d = abs(p.y) - half_; return p.x < 0. || p.x > l ? max(d, max(-p.x, p.x - l)) : d; }
  float vines(vec2 q) { // q: along the wall, up from the floor
    float a = 0., px = max(fwidth(q.x), fwidth(q.y)) * .9 + .004;
    for (int s = 0; s < 2; s++) {
      float fs = float(s), ph = fs * 2.3, x = q.x, mid = 1.15 + fs * .62, stem = mid + .34 * sin(x * .83 + ph) + .13 * sin(x * 2.05 + ph * 2.); float slope = .34 * .83 * cos(x * .83 + ph) + .13 * 2.05 * cos(x * 2.05 + ph * 2.);
      a = max(a, smoothstep(.009 + px, .004, abs(q.y - stem) / sqrt(1. + slope * slope)));
      float gap = .31, id0 = floor(x / gap);
      for (int j = -1; j < 2; j++) { float id = id0 + float(j), lx = (id + .5) * gap, side = mod(id, 2.) * 2. - 1.; float ly = mid + .34 * sin(lx * .83 + ph) + .13 * sin(lx * 2.05 + ph * 2.); float an = side * (.85 + .25 * sin(id * 3.7)) , c = cos(an), sn = sin(an); vec2 p = q - vec2(lx, ly); p = vec2(c * p.x + sn * p.y, -sn * p.x + c * p.y); float l = .20 + .09 * fract(sin(id * 12.9 + fs) * 43.7), d = leafShape(p, l, l * .27);
        a = max(a, max(smoothstep(.008 + px, .003, abs(d)), max(step(d, 0.) * .13, step(0., p.x) * step(p.x, l * .86) * smoothstep(.005 + px, .001, abs(p.y)) * .8))); }
    }
    return a;
  }`;
/** Inside a shop: its own light, dark until you walk in, then switched on from one side to the other. */
const IN_SHOP = (
  kind,
) => /* glsl */ `${kind === 'floor' || kind === 'plaster' ? 'float vR = -1., nearest = 3.22; vec3 vS = vec3(0.); for (int i = 0; i < 7; i++) { vec4 q = shopAt[i]; vec3 s = vec3(vP.x * q.y + vP.z * q.x, vP.y - q.z, vP.x * q.x - vP.z * q.y - 13.7); if (s.z > -.42 && s.z < 5. && abs(s.x) < nearest && s.y > -.05 && s.y < 3.2) { nearest = abs(s.x); vR = float(i); vS = s; } }' : ''} if (vR > -.5 && vS.z > ${kind === 'board' || kind === 'black' ? '.12' : '-.5'}) { int id = int(vR + .5); float w = wake[id]; int kd = int(shopWall[id] + .5);
    float x = (vS.x + 2.7) / 5.4 + vS.z * .05, k = clamp((w * 1.9 - x * .8) / .55, 0., 1.), edge = smoothstep(.0,.35,k) * smoothstep(1.,.45,k);
    vec3 glow = vec3(0.), nn = normalize(vN); float shine = 0.;
    ${kind === 'wood' ? 'if (abs(nn.y) < .3) { vec2 q = vec2(abs(nn.x * shopAt[id].x - nn.z * shopAt[id].y) > .6 ? vS.x : vS.z, vS.y); wall(kd, q, k, al, glow, shine); c = al * e; if (shine > .01) { vec3 v = normalize(vP - eye), n = dot(nn, v) > 0. ? -nn : nn; n = normalize(n + (texture2D(noise, vP.xz * .9 + vP.y).rgb - .5) * .16); vec3 r = reflect(v, n); c += (hall(vP, r, 2.5) * .10 + vec3(1.,.9,.75) * pow(max(r.y, 0.), 5.) * .10 * k) * shine; } }' : ''}
    ${kind === 'plaster' || kind === 'floor' || kind === 'board' ? 'if (nn.y < -.5 || (nn.y > .5 && vS.y > 2.5)) { float pd = length(vS.xz - vec2(0., 2.05)); c *= .34 + .75 * exp(-pd * pd * 1.1); }' : ''}
    ${kind === 'board' ? 'if (vS.z > .5 && vS.z < 3.2 && vS.y < 1.) { float g = dot(c, vec3(.33)); vec3 f = kd == 1 ? vec3(.40,.46,.62) : kd == 2 ? vec3(1.15,.46,.27) : kd == 3 ? vec3(.44,.66,.36) : kd == 4 ? vec3(1.5,.92,.80) : kd == 5 ? vec3(.38,.86,.80) : kd == 6 ? vec3(.26,.38,.62) : kd == 7 ? vec3(1.2,.50,.33) : kd == 8 ? vec3(.85,.45,.62) : vec3(1.2,.72,.42); c = g * f * 1.15; }' : ''}
    c = c * mix(vec3(1.), shopLight[id], .85) * mix(.30, 1.12, k) + glow; c += c * edge * 1.5 + vec3(1.,.66,.34) * edge * .035;
  }`;
export async function buildWorld(scene, tick = () => {}, ready = (shops) => {}) {
  U.noise.value = noiseTex();
  const names = Object.values(TILE).map((t) => t[0]);
  const [heads, buf, info, leaf, near, far, nearN, farN, ...tiles] = await Promise.all(
    [
      load.json('well.mesh.json'),
      load.bin('well.bin'),
      load.json('well.json'),
      load.tex('leaves.webp'),
      load.tex('light_near.webp'),
      load.tex('light_far.webp'),
      load.tex('night_near.webp'),
      load.tex('night_far.webp'),
      ...names.map((n) => load.tex(n + '.webp')),
    ].map((p) =>
      p.then((x) => {
        tick();
        return x;
      }),
    ),
  );
  ready(info.shops);
  tiles.forEach((t, i) => prep(t, names[i] === 't_paving' ? THREE.RepeatWrapping : THREE.MirroredRepeatWrapping, 8));
  prep(leaf, THREE.ClampToEdgeWrapping, 4);
  [near, far, nearN, farN].forEach((t) => prep(t, THREE.ClampToEdgeWrapping, 1));
  const tile = Object.fromEntries(Object.keys(TILE).map((k, i) => [k, tiles[i]])),
    solid = [],
    shiny = [];
  for (const m of heads) {
    const at = (k, n, norm?: boolean) => new THREE.BufferAttribute(view(buf, m[k]), n, norm),
      base: Record<string, THREE.BufferAttribute> = {
        position: at('pos', 3),
        normal: at('nor', 3, true),
        uv0: at('uv0', 2),
      };
    if (m.uv1) base.uv1 = at('uv1', 2, true);
    if (m.name === 'plants') {
      base.light = new THREE.BufferAttribute(view(buf, m.light), 3, true);
      base.lightN = new THREE.BufferAttribute(view(buf, m.lightN), 3, true);
      base.sway = at('sway', 1, true);
    }
    for (const p of m.mats) {
      const g = new THREE.BufferGeometry();
      for (const k in base) g.setAttribute(k, base[k]);
      g.setIndex(new THREE.BufferAttribute(view(buf, p.idx), 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 17, 0), 40);
      let mt;
      const kind = p.name.split('.')[0];
      if (m.name === 'plants') mt = leaves(leaf);
      else {
        const T = TILE[kind],
          c = FLAT[kind],
          wet = kind === 'paving' ? 1 : kind === 'floor' ? 0.45 : kind === 'rock' ? 0.55 : kind === 'deck' ? 0.6 : 0;
        mt = new THREE.ShaderMaterial({
          uniforms: {
            ...U,
            map: { value: T ? tile[kind] : null },
            lm: { value: m.name === 'near' ? near : far },
            ln: { value: m.name === 'near' ? nearN : farN },
          },
          side: THREE.DoubleSide,
          transparent: kind === 'deck',
          depthWrite: kind !== 'deck',
          vertexShader:
            kind === 'paving'
              ? VERT.replace(
                  'void main(){',
                  `void main(){ vec3 position = position; float cq = position.x * ${Math.cos(FALL).toFixed(4)} - position.z * ${Math.sin(FALL).toFixed(4)}, ct = position.x * ${Math.sin(FALL).toFixed(4)} + position.z * ${Math.cos(FALL).toFixed(4)}; if (abs(ct) < 4.3 && cq > 10.4) position.y = min(position.y, -.5 * smoothstep(.02, .3, (cq - 10.4) / 8.2) + .006 * step(-.02, position.y));`,
                )
                  .replace('vec3 position = position;', 'vec3 pos = position;')
                  .replace(/position\.(x|y|z)/g, 'pos.$1')
                  .replace('vP = position', 'vP = pos')
                  .replace('vec4(position', 'vec4(pos')
              : VERT,
          fragmentShader: /* glsl */ `
          uniform vec4 shopAt[7]; uniform sampler2D map, lm, ln, noise${kind === 'rock' ? ', worms' : ''}; uniform float time, wet; varying vec2 vA, vB; varying vec3 vP, vN; ${FINISH} ${wet || kind === 'wood' ? REFLECT : ''} ${ROOM} ${kind === 'board' ? VINES : ''}
          void main(){
            ${kind === 'rock' ? `if (vP.y > 4.36 && length(vP.xz) > 10.3) discard; float lq = vP.x * ${Math.cos(FALL).toFixed(4)} - vP.z * ${Math.sin(FALL).toFixed(4)}; if (abs(lq - 13.75) < .02 && vP.y < 3.3 + .75 * texture2D(noise, vP.xz * .31).r + .2 * texture2D(noise, vP.xz * 1.3).g) discard;` : ''}
            ${kind === 'rock' ? 'vec3 bw = pow(abs(normalize(vN)), vec3(4.)); bw /= bw.x + bw.y + bw.z; vec3 al = pow(texture2D(map, vP.zy * .42).rgb * bw.x + texture2D(map, vP.xz * .42).rgb * bw.y + texture2D(map, vP.xy * .42).rgb * bw.z, vec3(2.2)); float fine = texture2D(noise, vP.zy * .9).r * bw.x + texture2D(noise, vP.xz * .9).r * bw.y + texture2D(noise, vP.xy * .9).r * bw.z; float grit = texture2D(noise, vP.zy * 3.7).g * bw.x + texture2D(noise, vP.xz * 3.7).g * bw.y + texture2D(noise, vP.xy * 3.7).g * bw.z; al *= (.35 + 1.3 * smoothstep(.2, .8, fine)) * (.45 + 1.1 * grit);' : T ? `vec3 al = pow(texture2D(map, vA * ${(1 / T[1]).toFixed(4)}).rgb, vec3(2.2));` : `vec3 al = vec3(${c.join(',')});`}
            ${T ? `al *= .78 + .5 * texture2D(noise, vA * ${kind === 'paving' ? '.037' : '.051'}).r;` : ''}
            vec3 e = texture2D(lm, vB).rgb, en = texture2D(ln, vB).rgb; e = e*e*e*24. * mix(vec3(1.), vec3(1.22,.98,.66), gold) * (1. - .35 * wet); en = en*en*en*24.; e = mix(e, en * 1.6, night); float lu = dot(e, vec3(.3,.59,.11)); e = mix(vec3(lu), e, ${kind === 'plaster' || kind === 'wood' || kind === 'floor' ? '.72' : kind === 'board' ? '.46' : '.62'}); e *= pow(lu + .012, -.24) * ${{ board: '1.02', wood: '.78', plaster: '.40', floor: '.80', paving: '.62', rock: '1.7' }[kind] || '1.0'}; e += mix(vec3(.030,.034,.033), vec3(.006,.012,.017), night) * ${kind === 'rock' || kind === 'paving' ? '.5' : '1.'};
            ${
              kind === 'rock'
                ? `float rn = texture2D(noise, vP.zy * .21).b * bw.x + texture2D(noise, vP.xz * .21).b * bw.y + texture2D(noise, vP.xy * .21).b * bw.z; al = pow(al, vec3(1.15)) * (.35 + 1.9 * smoothstep(.25, .8, rn)); al = mix(vec3(dot(al, vec3(.33))), al, .5); float moss = smoothstep(.62, .86, normalize(vN).y * .32 + texture2D(noise, vP.xz * .16 + vP.y * .1).g * .62 + (rn - .5) * .5) * smoothstep(7., 0., abs(vP.y)); al = mix(al, vec3(.030,.044,.016) * (.6 + rn), moss * .7);
              vec3 wetGlint; float along = vP.x * ${COS} - vP.z * ${SIN}, inside = smoothstep(11.9, 14.4, along); float gy = dot(al, vec3(.33)); al = mix(al, vec3(.12,.118,.11) * (.62 + .6 * smoothstep(.02, .2, gy)) * mix(1., .30, smoothstep(.75, .1, vP.y)) * mix(vec3(.62,.86,1.), vec3(1.), smoothstep(.0, 1.2, vP.y)), inside); e *= 1. - .80 * inside;
              vec3 cv = normalize(eye - vP), cn = normalize(vN); if (dot(cn, cv) < 0.) cn = -cn; vec3 cb = vec3(texture2D(noise, vP.zy * .8).r, texture2D(noise, vP.xz * .8).g, texture2D(noise, vP.xy * .8).b) - .5; cn = normalize(cn + cb * 1.1);
              vec4 worm = texture2D(worms, vec2((along - 11.4) / 7.4, (-vP.x * ${SIN} - vP.z * ${COS} + 3.8) / 7.6)); // the glow-worms light the rock they hang from
              e += inside * vec3(.04,.62,.78) * (.045 + .16 * smoothstep(-.6, 3.2, vP.y) * (.35 + .65 * max(cn.y, 0.)) + 2.4 * worm.g * smoothstep(1.4, 3., vP.y));
              vec3 tl = vec3(${LAMP}) - vP; float td = dot(tl, tl); e += inside * vec3(3.1,1.7,.72) * max(dot(cn, normalize(tl)) * .75 + .25, 0.) / (.9 + td * 1.7) * (.5 + rn);
              { vec3 ru = reflect(-cv, cn); wetGlint = inside * (vec3(.08,.7,.8) * pow(max(ru.y, 0.), 26.) * .05 + vec3(1.,.55,.2) * pow(max(dot(ru, normalize(tl)), 0.), 22.) * .30 / (.6 + td)); wetGlint += inside * vec3(.10,.8,.9) * pow(max(ru.y, 0.), 60.) * 1.6 * smoothstep(.45, .8, texture2D(noise, vP.xz * 1.3).r) * (.4 + 3. * worm.g); }
              float cu = texture2D(noise, vP.xy * .55 + vec2(time * .05, time * .11)).r * texture2D(noise, vP.zy * .7 - vec2(time * .07, -time * .09)).g; e += vec3(.55,.80,.85) * smoothstep(.27, .42, cu) * smoothstep(14.2, 12.2, along) * inside * (1. - .7 * night) * .8;`
                : ''
            }
            ${kind === 'board' ? 'float gy = dot(al, vec3(.33)); al = (gy * .62 + .058) * vec3(1.0, 1.005, .985) * (.80 + .42 * texture2D(noise, vA * vec2(.31, .045)).g);' : ''}
            ${kind === 'wood' ? 'al = mix(vec3(dot(al, vec3(.35,.5,.15))), al, .74) * vec3(.92,.95,1.0);' : ''} ${kind === 'wood' ? 'if (abs(vN.y) < .3) { float sx = (fract(vA.x / 1.7) - .5) * 1.7, sy = 3. - vA.y; e *= .50 + 1.15 * exp(-sx * sx / (.05 + .16 * sy)) * exp(-sy * .42) * step(-.2, sy); }' : ''} ${kind === 'floor' || kind === 'plaster' ? 'if (!gl_FrontFacing) e *= .03;' : ''} ${kind === 'warm' ? 'vec3 c = al * 7.;' : kind === 'rock' ? 'vec3 c = al * e + wetGlint;' : 'vec3 c = al * e;'}
            ${
              wet
                ? `vec3 v = normalize(vP - eye), n = normalize(vN); float up = smoothstep(.55, .95, n.y);
              float w = texture2D(noise, vP.xz * .085).g; float puddle = ${kind === 'paving' ? '.35+.65*smoothstep(.36,.60,w)' : kind === 'floor' ? 'smoothstep(.35,.75,w)*.8+.2' : '.6'};
              vec2 r = (texture2D(noise, vP.xz * .9).rg - .5) * ${kind === 'rock' ? '.5' : '.10'}; ${kind === 'rock' ? 'vec3 w3 = vec3(texture2D(noise, vP.zy * 1.1).r, texture2D(noise, vP.xz * 1.1).g, texture2D(noise, vP.xy * 1.1).b) - .5; vec3 rn3 = normalize(n * sign(-dot(n, v) + 1e-4) + w3 * 1.5); vec3 d = reflect(v, rn3); up = 1.; puddle = 1.;' : 'vec3 d = reflect(v, normalize(vec3(r.x, 1., r.y))); d.y = abs(d.y);'}
              float f = ${kind === 'rock' ? '.05 + .55 * pow(1. - clamp(-dot(v, rn3), 0., 1.), 3.)' : '.03 + .75 * pow(1. - clamp(-dot(v, vec3(0.,1.,0.)), 0., 1.), 4.)'}; c = mix(c, c * ${kind === 'paving' ? '.62' : '.85'}, puddle * up); c += hall(vP, d, ${kind === 'paving' ? '1.5' : '3.2'}) * f * puddle * up * ${wet.toFixed(2)};`
                : ''
            }
            ${
              kind === 'board'
                ? `if (abs(length(vP.xz) - 13.7) < .04 && abs(normalize(vN).y) < .3) { float far1 = distance(vP, eye); if (far1 < 13.) { vec2 q = vec2(vA.x, vP.y - climb(vA.x / 86.08)); if (q.y > .15 && q.y < 2.7) { float hit = wave(vP), on = max(hit, smoothstep(11.5, 7., far1 + (texture2D(noise, q * .18).r - .5) * 5.)); if (on > .01) { float a = vines(q) * on; c = mix(c, c * .55 + mix(mix(vec3(.85,.42,.12), sin(q.x * .13) > 0. ? vec3(.80,.20,.13) : vec3(.20,.50,.26), smoothstep(.25, .8, abs(sin(q.x * .13)))), mix(vec3(.04,.62,.60), vec3(.28,.22,.95), .5 + .5 * sin(q.x * .13)), night) * (.34 + .55 * pow(.5 + .5 * sin(q.x * 1.7 - time * 1.3), 4.) + 1.9 * hit), a); } } } }`
                : ''
            }
            ${kind === 'bronze' ? `if (distance(vP.xz, vec2(${PLINTH[0].toFixed(3)}, ${(-PLINTH[1]).toFixed(3)})) < .8 && vP.y < 1.) c = vec3(.035,.028,.022) * (.4 + 1.2 * texture2D(noise, vP.xz * 1.9).r);` : ''}
            ${kind === 'rock' || kind === 'paving' || kind === 'deck' ? '' : IN_SHOP(kind)}
            gl_FragColor = vec4(film(mist(c, vP)), ${kind === 'deck' ? '.40' : '1.'});
          }`,
        });
      }
      const o = new THREE.Mesh(g, mt);
      o.matrixAutoUpdate = false;
      o.frustumCulled = false;
      o.name = m.name + ':' + kind;
      o.renderOrder = m.name === 'plants' ? 2 : kind === 'board' ? 0 : 1;
      scene.add(o);
      (m.name === 'plants' ? shiny : solid).push(o);
    }
  }
  const post = new THREE.MeshBasicMaterial({ color: '#2a2320' });
  for (const b of info.bridges) {
    const a = V(b.a[0], b.a[1], b.a[2]),
      c = V(b.b[0], b.b[1], b.b[2]),
      d = c.clone().sub(a),
      sd = new THREE.Vector3(d.z, 0, -d.x).normalize();
    for (const s of [-1, 1]) {
      const g = new THREE.BufferGeometry(),
        q = sd.clone().multiplyScalar(s * b.w),
        v = [a, c, c, a].map((p, i) =>
          p
            .clone()
            .add(q)
            .setY(p.y + (i > 1 ? 1.06 : 0.06)),
        );
      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          v.flatMap((p) => [p.x, p.y, p.z]),
          3,
        ),
      );
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: { ...U, n: { value: sd } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader:
            'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
          fragmentShader: `uniform vec3 n; varying vec3 vP; ${FINISH} ${REFLECT} void main(){ vec3 v=normalize(vP-eye); float f=.06+.94*pow(1.-abs(dot(v,n)),5.); vec3 c=hall(vP,reflect(v,n),1.)*1.1+vec3(.02,.035,.03); gl_FragColor=vec4(film(mist(c,vP)),.15+f*.6); }`,
        }),
      );
      m.renderOrder = 5;
      m.frustumCulled = false;
      scene.add(m);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 1.1, 0.035), post, 9),
        M = new THREE.Matrix4();
      for (let i = 0; i < 9; i++) {
        const p = a
          .clone()
          .lerp(c, i / 8)
          .add(q);
        M.setPosition(p.x, p.y + 0.55, p.z);
        im.setMatrixAt(i, M);
      }
      im.frustumCulled = false;
      scene.add(im);
    }
  }
  scene.add(caveRoof());
  return { info, solid, plants: shiny };
}
/** Closes the gap in the rock over the cave mouth. */
function caveRoof() {
  const g = new THREE.BufferGeometry(),
    p = [],
    ix = [],
    N = 20,
    c = Math.cos(FALL),
    s = Math.sin(FALL),
    R = (a, b) => {
      const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5;
      return x - Math.floor(x);
    };
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= N; j++) {
      const q = 11.2 + (4.2 * i) / N,
        t = (j / N - 0.5) * 7.4,
        z = 3.55 - 0.055 * t * t + 0.1 * Math.sin(i * 1.3 + j * 0.7) + 0.24 * (R(i, j) - 0.5),
        v = V(q * c - t * s, q * s + t * c, Math.min(z, 3.88));
      p.push(v.x, v.y, v.z);
    }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const a = i * (N + 1) + j;
      ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vP, vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D noise; varying vec3 vP, vN; ${FINISH} void main(){ vec3 n=normalize(vN); if(n.y>0.) n=-n; float r=texture2D(noise,vP.xz*.21).b*.3+texture2D(noise,vP.xz*.9).r*.35+texture2D(noise,vP.xz*3.7).g*.35; r=smoothstep(.25,.75,r); vec3 w3=vec3(texture2D(noise,vP.xz*1.1).r,texture2D(noise,vP.xz*1.1+.3).g,texture2D(noise,vP.xz*1.1+.6).b)-.5; n=normalize(n+w3*1.7); float out1=smoothstep(15.2,11.4,vP.x*${Math.cos(FALL).toFixed(4)}-vP.z*${Math.sin(FALL).toFixed(4)}); vec3 l=vec3(.035,.030,.026)+vec3(.42,.50,.50)*out1*pow(max(dot(n,vec3(-.50,-.42,.75)),0.),1.6); l=mix(l,vec3(.004,.05,.075)+vec3(.05,.03,.01)*(1.-out1),night); l+=vec3(.05,.62,.78)*(.02+.16*pow(max(dot(n,normalize(vec3(.4,-.5,.3))),0.),2.))*smoothstep(11.9,13.8,vP.x*${COS}-vP.z*${SIN})*(.4+r); gl_FragColor=vec4(film(mist(vec3(.30,.28,.25)*(.2+1.3*r)*l,vP)),1.); }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}
function leaves(map) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: map } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
    attribute vec2 uv0; attribute vec3 light, lightN; attribute float sway; uniform float time; uniform vec4 touch; varying float vH; varying vec3 vM; varying vec2 vA; varying vec3 vL, vP, vN;
    void main(){ vA = uv0; vL = light; vM = lightN; vN = normal; vec3 p = position; float a = time * .9 + p.x * .7 + p.z * .9 + p.y * .35; p.x += sin(a) * sway * .075; p.z += cos(a * .83 + 1.) * sway * .075; float td = distance(p, touch.xyz); vH = smoothstep(1.9, .2, td) * exp(-touch.w * 1.5); p += vec3(sin(touch.w * 17. + p.y * 3.), .35 * sin(touch.w * 13. + p.x * 4.), cos(touch.w * 15. + p.x * 3.)) * vH * (.35 + sway) * .16; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */ `
    uniform sampler2D map, noise; uniform float time; varying float vH; varying vec2 vA; varying vec3 vL, vM, vP, vN; uniform float rise; ${FINISH}
    void main(){ vec4 t = texture2D(map, vA); if (t.a < .42) discard; vec3 al = pow(t.rgb, vec3(2.2)); float g1 = texture2D(noise, vP.xz * .11 + vP.y * .07).r, g2 = texture2D(noise, vP.xz * .9 + vP.y * .5).g; al = mix(vec3(dot(al, vec3(.3,.6,.1))), al, .66) * mix(vec3(.30,.40,.30), vec3(.74,.66,.36), clamp(g1 * 1.5 - .35 + (g2 - .5) * .5, 0., 1.)); float d = distance(vP, eye);
      vec3 l = mix(vL * vL * vL * 24. * mix(vec3(1.), vec3(1.25,.98,.62), gold), vM * vM * vM * 24. * 1.7, night); float lu = dot(l, vec3(.3,.59,.11)); l *= pow(lu + .02, -.26) * 1.05; l += mix(vec3(.045,.055,.045), vec3(.010,.022,.026), night); vec3 v = normalize(vP - eye); float back = pow(max(dot(v, normalize(vec3(.12, .8, .1))), 0.), 3.); vec3 c = al * l * (1. + back * 1.3) + al * vec3(.5,.7,.1) * back * .12 * (1. - night);
      { float gl = smoothstep(.60, .74, texture2D(noise, vP.xz * .17 + vP.y * .13 + .4).b) * (.6 + .4 * sin(time * .7 + vP.y * .8 + vP.x)); c += mix(vec3(.02,.42,.34), vec3(.03,.24,.62), smoothstep(.35, .65, g1)) * pow(dot(t.rgb, vec3(.33)) * 1.7, 2.) * gl * night * (1.05 + 2.2 * smoothstep(rise, rise - 3., vP.y) * step(.01, rise) + 5. * smoothstep(1.6, .0, abs(vP.y - rise + .6)) * step(.01, rise)); }
      float sp = pow(max(0., abs(dot(normalize(vN), normalize(vec3(0.,1.,0.) - v)))), 24.); c += l * sp * .035 + al * vec3(1.5,2.2,.7) * vH; gl_FragColor = vec4(film(mist(c, vP)), 1.); }`,
  });
}
/** Waterfall, pool, mist, shafts of light, sky and drifting specks. */
export function buildAir(scene, quality) {
  const q = new THREE.Group();
  scene.add(q);
  const fall = V(FR * Math.cos(FALL), FR * Math.sin(FALL), 0);
  // sky
  const sky = new THREE.Mesh(
    new THREE.CircleGeometry(30, 40),
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
      fragmentShader: `uniform sampler2D noise; uniform float time; varying vec3 vP; ${FINISH} void main(){ float n=texture2D(noise,vP.xz*.021+time*.0012).r*.7+texture2D(noise,vP.xz*.055-time*.002).g*.3; vec3 c=mix(vec3(.62,.86,1.15),vec3(1.9,1.95,2.),smoothstep(.36,.62,n)); c*=mix(vec3(1.),vec3(1.28,.93,.6),gold); vec2 q=vP.xz*1.15, id=floor(q); vec2 f=fract(q)-.5; float hs=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5); vec2 of=vec2(fract(hs*37.),fract(hs*91.))-.5; float star=step(.72,hs)*smoothstep(.09,.0,length(f-of*.7))*(.6+.4*sin(time*(1.+hs*3.)+hs*40.)); float md=distance(vP.xz,vec2(-2.6,2.2)); vec3 nc=vec3(.010,.026,.058)+vec3(.05,.09,.15)*smoothstep(.45,.8,n)+vec3(.9,.95,1.)*star*1.5*smoothstep(.75,.45,n)+vec3(1.9,1.95,1.8)*smoothstep(1.55,1.45,md)*(.75+.4*texture2D(noise,vP.xz*.21).g)+vec3(.12,.17,.24)*exp(-md*.35); c=mix(c,nc,night); gl_FragColor=vec4(film(c*1.15),1.); }`,
    }),
  );
  sky.rotation.x = Math.PI / 2;
  sky.position.y = 40;
  q.add(sky);
  // falling water: curved sheets, faster as they fall
  const sheet = (w0, w1, turn, off, a, sp, F = fall, H = 34.2) => {
    const n = 40,
      m = 6,
      g = new THREE.BufferGeometry(),
      p = [],
      uv = [],
      ix = [],
      c = Math.cos(turn),
      s = Math.sin(turn);
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const t = i / n,
          x = (j / m - 0.5) * 2,
          w = w0 + (w1 - w0) * t ** 0.8,
          bulge = (1 - x * x) * 0.28 * (0.4 + t),
          out = 0.25 * Math.sqrt(t);
        const X = (x * w) / 2,
          Z = bulge + off;
        p.push(
          F.x + X * c + Z * s - Math.cos(FALL) * out,
          H * (1 - t) - 0.2,
          F.z - X * s + Z * c + Math.sin(FALL) * out,
        );
        uv.push(j / m, t);
      }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a0 = i * (m + 1) + j;
        ix.push(a0, a0 + m + 1, a0 + 1, a0 + 1, a0 + m + 1, a0 + m + 2);
      }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const o = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...U },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader:
          'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform sampler2D noise; uniform float time, rise; varying vec2 vU; varying vec3 vP; ${FINISH}
      void main(){ float t=vU.y, y=sqrt(t+.012); vec2 k=vec2(vU.x*${(w1 * 0.55).toFixed(2)}+${off.toFixed(2)}, y*3.1-time*${sp.toFixed(2)});
        float a=texture2D(noise,vec2(k.x*1.1,k.y*.34)).r, b=texture2D(noise,vec2(k.x*3.1+.3,k.y*.62+.2)).g, c=texture2D(noise,vec2(k.x*.45,k.y*.95)).b;
        float cl=texture2D(noise,vec2(k.x*.9+.6,k.y*.16+.1)).a; float body=a*.42+b*.5+c*.28+(cl-.5)*.55*smoothstep(.02,.5,t); float edge=smoothstep(0.,.22,vU.x)*smoothstep(1.,.78,vU.x); float rag=(texture2D(noise,vec2(k.x*.25+.2,k.y*.5)).r-.5)*.36; edge=smoothstep(0.,.16,vU.x+rag*smoothstep(.02,.3,t)-.06)*smoothstep(1.,.84,vU.x+rag*smoothstep(.02,.3,t)+.06); float brk=mix(.45,.66,smoothstep(.02,.7,t)); float al=smoothstep(brk-.09,brk+.13,body*(.62+.5*edge)); al*=edge*${a.toFixed(2)}*smoothstep(1.,.955,t);
        vec3 col=mix(vec3(.55,.62,.64),vec3(1.7,1.8,1.85),smoothstep(6.,31.,vP.y))*(.55+.75*body); col=mix(col,(vec3(.05,.10,.16)+vec3(.0,.17,.24)*smoothstep(7.,0.,vP.y)+vec3(.12,.17,.24)*smoothstep(12.,32.,vP.y))*(.35+1.3*body*body),night); col+=vec3(.05,.75,.85)*night*step(.01,rise)*smoothstep(rise,rise-2.5,vP.y)*(.25+1.5*body*body); gl_FragColor=vec4(film(mist(col,vP)),al); }`,
      }),
    );
    o.renderOrder = 6;
    o.frustumCulled = false;
    q.add(o);
  };
  const face = Math.atan2(-Math.cos(FALL), Math.sin(FALL));
  sheet(1.2, 1.9, face, 0, 0.8, 0.95);
  sheet(0.95, 2.5, face + 0.55, 0.16, 0.42, 1.15);
  if (quality > 0) sheet(0.9, 2.5, face - 0.7, -0.14, 0.5, 1.05);
  // water also slips over the edge of the ramp, in front of the cave
  for (const [o, w, q1] of [
    [-1.55, 0.5, 9.85],
    [1.35, 0.75, 9.8],
    [2.35, 0.35, 9.7],
  ])
    sheet(
      w * 0.7,
      w * 1.5,
      face,
      0,
      0.42,
      0.42,
      V(q1 * Math.cos(FALL) - o * Math.sin(FALL), q1 * Math.sin(FALL) + o * Math.cos(FALL), 0),
      3.75,
    );
  // pool
  const cx = 5.4 * Math.cos(FALL),
    cy = 5.4 * Math.sin(FALL),
    pg = new THREE.BufferGeometry(),
    pp = [],
    pi = [],
    N = 56,
    M = 10;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const f = (i / N) * TAU,
        r = ((poolR(f) + 0.15) * j) / M,
        w = V(cx + Math.cos(f) * r, cy + Math.sin(f) * r, -0.24);
      pp.push(w.x, w.y, w.z);
    }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j;
      pi.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2);
    }
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
  pg.setIndex(pi);
  const pool = new THREE.Mesh(
    pg,
    new THREE.ShaderMaterial({
      uniforms: { ...U, fall: { value: fall } },
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec4 touch; uniform sampler2D noise; uniform float time, wet; uniform vec3 fall; varying vec3 vP; ${FINISH} ${REFLECT}
    void main(){ vec2 p=vP.xz; float d=distance(p,fall.xz); vec2 o=(p-fall.xz)/max(d,.01); vec2 n=(texture2D(noise,p*.16+vec2(time*.021,time*.013)).rg-.5)+(texture2D(noise,p*.41-vec2(time*.03,-time*.024)).gb-.5)*.7; n+=o*sin(d*7.-time*7.5)*.34*exp(-d*.55); float td=distance(p,touch.xz), tk=td-touch.w*1.5, tw=exp(-tk*tk*5.)*smoothstep(3.6,.4,touch.w)*step(touch.y,.6); n+=(p-touch.xz)/max(td,.02)*sin(tk*17.)*tw*1.5; vec3 v=normalize(vP-eye); vec3 nn=normalize(vec3(n.x*.32,1.,n.y*.32)); vec3 r=reflect(v,nn); r.y=abs(r.y);
      float f=.04+.96*pow(1.-clamp(-dot(v,nn),0.,1.),4.); vec3 c=vec3(.010,.022,.019)+vec3(.003,.105,.135)*night*(.35+.9*texture2D(noise,p*.12+n*.2).r)+hall(vP,r,.4)*(f*.85+.05); if(wet>.01){ for(int i=0;i<3;i++){ float fi=float(i); vec2 g=p*(1.3+fi*.37)+fi*3.7, id=floor(g); float hh=fract(sin(dot(id,vec2(41.3+fi,289.1)))*43758.5), tt=fract(time*(.8+hh*.5)+hh*7.); vec2 w=fract(g)-.5-(vec2(fract(hh*17.),fract(hh*53.))-.5)*.5; float rr=length(w); c+=vec3(.16,.19,.19)*smoothstep(.035,.0,abs(rr-tt*.45))*(1.-tt)*wet; } } float f0=fract(time*.45), f1=fract(time*.45+.5), k=abs(f0*2.-1.); vec2 a0=p-o*f0*.9, a1=p-o*f1*.9+3.7; float n0=mix(texture2D(noise,a0*.8).r,texture2D(noise,a1*.8).r,k), n1=mix(texture2D(noise,a0*.36).b,texture2D(noise,a1*.36).b,k); float foam=smoothstep(1.7,.2,d+n0*1.9-.7); foam+=smoothstep(.58,.80,n1*.7+n0*.25+.4*exp(-d*.6))*.4; c=mix(c,mix(vec3(.62,.72,.73),vec3(.05,.30,.38),night),clamp(foam,0.,1.)*.8); c+=mix(vec3(.30,.34,.32),vec3(.08,.75,.80),night)*tw*(.45+.55*sin(tk*17.)); gl_FragColor=vec4(film(mist(c,vP)),.94); }`,
    }),
  );
  pool.renderOrder = 3;
  q.add(pool);
  // soft sprites: spray at the foot of the fall, warm glows
  const puff = (n, place, col, size, al, speed, order = 7) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [x, y, z, s] = place(i);
      at.set([x, y, z, s], i * 4);
    }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
    g.instanceCount = n;
    const o = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...U, col: { value: new THREE.Vector3(...col) } },
        transparent: true,
        depthWrite: false,
        blending: speed < 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: `attribute vec4 at; uniform float time; varying vec2 vU; varying float vA; varying vec3 vP; void main(){ vU=position.xy; float s=at.w; vec3 c=at.xyz; ${speed > 0 ? `float l=fract(time*${speed.toFixed(3)}+s*7.31); c.y+=l*2.6; c.xz+=normalize(c.xz-vec2(${fall.x.toFixed(2)},${fall.z.toFixed(2)})+.001)*l*1.6; vA=sin(l*3.1416); float z=${size.toFixed(2)}*(.5+l);` : `vA=1.; float z=${size.toFixed(2)}*s;`} vP=c; vec4 m=viewMatrix*vec4(c,1.); m.xy+=position.xy*z; vA*=smoothstep(.6,2.5,-m.z); gl_Position=projectionMatrix*m; }`,
        fragmentShader: `uniform sampler2D noise; uniform vec3 col; uniform float time; varying vec2 vU; varying float vA; varying vec3 vP; ${FINISH} void main(){ float r=length(vU); float a=smoothstep(1.,0.,r); a*=a; ${speed > 0 ? 'a*=.35+1.1*texture2D(noise,vU*.22+vP.xz*.3+time*.02).r;' : ''} gl_FragColor=vec4(${speed < 0 ? 'col*a*vA' : 'film(mix(col,vec3(.03,.20,.25),night))'},a*vA*${al.toFixed(3)}); }`,
      }),
    );
    o.renderOrder = order;
    o.frustumCulled = false;
    q.add(o);
    return o;
  };
  puff(
    quality > 0 ? 26 : 14,
    (i) => {
      const a = i * 2.4,
        r = 0.3 + (i % 5) * 0.32;
      return [fall.x + Math.cos(a) * r, 0.05, fall.z + Math.sin(a) * r, 0.1 + i * 0.137];
    },
    [0.6, 0.67, 0.68],
    1.7,
    0.22,
    0.15,
  );
  // warm glow from the shops up the ramp, and blue water light in the cave
  {
    const l = [];
    for (const u of SHOP_U) l.push(P(13.4, u, 1.6), P(13.4, u, h(u) + 1.6));
    for (let u = 1.17; u < 5.4; u += 1 / 6) l.push(P(13.4, u, h(u) + 1.6));
    puff(l.length, (i) => [l[i].x, l[i].y, l[i].z, i % 2 ? 0.75 : 1], [1, 0.62, 0.3], 2.3, 0.16, -1, 4);
    for (const s of [-1, 1]) {
      const b = V(
        12.8 * Math.cos(FALL) - s * 2.3 * Math.sin(FALL),
        12.8 * Math.sin(FALL) + s * 2.3 * Math.cos(FALL),
        0.1,
      );
      puff(1, () => [b.x, b.y, b.z, 1], [0.05, 0.42, 0.85], 1.0, 0.45, -1, 4);
    }
  }
  // shafts of light
  const dir = new THREE.Vector3(-0.46, -1, -0.2).normalize(),
    beams = new THREE.BufferGeometry(),
    bp = [],
    bu = [],
    bi = [];
  let k = 0;
  const side = new THREE.Vector3(),
    side2 = new THREE.Vector3();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU * 1.6 + 0.4,
      r = 1.2 + (i % 3) * 2.3,
      o = new THREE.Vector3(Math.cos(a) * r, 34.8, Math.sin(a) * r),
      L = 27 + (i % 4) * 3,
      w = 0.7 + (i % 3) * 0.55;
    side.crossVectors(dir, new THREE.Vector3(Math.sin(i * 1.7), 0, Math.cos(i * 1.7))).normalize();
    side2.crossVectors(dir, side).normalize();
    for (const s of [side, side2]) {
      for (const [e, t] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        const p = o
          .clone()
          .addScaledVector(dir, L * t)
          .addScaledVector(s, e * w * (1 + t * 0.7));
        bp.push(p.x, p.y, p.z);
        bu.push(e, t, i * 0.37 + (s === side ? 0 : 0.5));
      }
      bi.push(k, k + 1, k + 2, k, k + 2, k + 3);
      k += 4;
    }
  }
  beams.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  beams.setAttribute('q', new THREE.Float32BufferAttribute(bu, 3));
  beams.setIndex(bi);
  const shafts = new THREE.Mesh(
    beams,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute vec3 q; varying vec3 vQ,vP; void main(){ vQ=q; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform sampler2D noise; uniform float time, night, wet, gold; uniform vec3 eye; varying vec3 vQ,vP; void main(){ float e=1.-abs(vQ.x); e=e*e*(3.-2.*e); float n=texture2D(noise,vec2(vQ.x*.12+vQ.z,vQ.y*.16+time*.006)).r; float b=.6+.4*sin(time*.23+vQ.z*19.); float a=e*smoothstep(1.,.35,vQ.y)*smoothstep(0.,.05,vQ.y)*(.25+n)*b*smoothstep(1.,7.,distance(vP,eye)); gl_FragColor=vec4(mix(mix(vec3(1.,.95,.82),vec3(1.5,.92,.42)*1.25,gold),vec3(.34,.5,.72)*.42,night)*a*.17*(1.-.85*wet*(1.-night)),1.); }',
    }),
  );
  shafts.renderOrder = 8;
  shafts.frustumCulled = false;
  q.add(shafts);
  // specks floating in the light
  const n = quality > 0 ? 420 : 200,
    sp = new Float32Array(n * 3);
  let s = 3;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      r = Math.sqrt(R()) * 11;
    sp.set([Math.cos(a) * r, R() * (i % 2 ? 17 : 5), Math.sin(a) * r], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const specks = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'uniform float time, night; varying float vA; void main(){ vec3 p=position; p.y=mod(p.y-time*.12*(1.-night),17.); p.x+=sin(time*.3+p.y*2.)*.35; p.z+=cos(time*.23+p.x)*.3; vec4 m=viewMatrix*vec4(p,1.); vA=.35+.65*fract(position.x*7.13); vA*=smoothstep(.3,1.5,-m.z)*smoothstep(26.,5.,-m.z); float bl=pow(max(0.,sin(time*(.5+fract(position.z*3.1))+position.x*9.)),3.); vA=mix(vA,bl*3.2*step(fract(position.z*5.7),.6),night); gl_Position=projectionMatrix*m; gl_PointSize=clamp(mix(22.,60.,night)/max(-m.z,.1),1.,mix(5.,12.,night)); }',
      fragmentShader:
        'uniform float night; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(1.,.96,.84),vec3(1.,.86,.30),night)*smoothstep(1.,0.,r)*vA*.30,1.); }',
    }),
  );
  specks.renderOrder = 9;
  specks.frustumCulled = false;
  q.add(specks);
  const dl = [];
  for (let u = 0.32; u < 5.6; u += 0.026) dl.push(P(12, u, h(u) - 0.47).toArray());
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(dl.flat(), 3));
  const spots = new THREE.Points(
    lg,
    new THREE.ShaderMaterial({
      uniforms: { ...U, res: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'uniform float res; varying float vA; void main(){ vec4 m=viewMatrix*vec4(position,1.); vA=smoothstep(45.,12.,-m.z)*smoothstep(-.05,.25,normalize(position-cameraPosition).y); gl_Position=projectionMatrix*m; gl_PointSize=clamp(res*.16/max(-m.z,.5),3.,60.); }',
      fragmentShader:
        'varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float c=smoothstep(.36,.22,r)+smoothstep(1.,0.,r)*smoothstep(1.,0.,r)*.35; gl_FragColor=vec4(vec3(1.,.80,.52)*c*vA,1.); }',
    }),
  );
  spots.frustumCulled = false;
  spots.renderOrder = 4;
  q.add(spots);
  return { group: q, puff, pool, shafts, spots, specks, sheet };
}
