// The flowers: closed buds that open on something true, and the ones you found, growing by the pool.
import * as THREE from 'three';
import { U, FINISH } from './world';
import { TAU, RI, RO, SHOP_U, BRIDGE, WALK_TOP, FALL, V, th, h, uAt, poolR, clamp, step } from './core';
import { STOCK, SYM, CHEAP } from './stock';
const many = 80,
  few = 15,
  LOWEST_NEEDS = 5;
export const isLow = (d) =>
  d.line?.length >= LOWEST_NEEDS && d.price <= Math.min(...d.line) + 1e-9 && Math.max(...d.line) > d.price;
/** What each flower means. has(d) is the rule, so a flower can never say something its product does not show. */
export const KINDS = {
  sunfall: {
    name: 'Sunfall',
    means: 'A real price drop',
    why: 'It only opens on a price under its usual.',
    none: 'No price is under its usual today.',
    has: (d) => d.usual > d.price,
    n: 9,
    layers: 3,
    len: 0.36,
    wid: 0.075,
    a: 1.22,
    c: 0.35,
    pow: 0.8,
    A: [1, 0.2, 0.02],
    B: [1, 0.66, 0.1],
    C: [0.42, 0.03, 0.0],
    st: 14,
    css: '#ff9d1f,#c93a05',
  },
  nightwell: {
    name: 'Nightwell',
    means: 'The lowest price of the last two weeks',
    why: 'It only opens on the lowest price in our last two weeks of records.',
    none: 'Nothing is at its lowest price today.',
    has: isLow,
    n: 7,
    layers: 2,
    len: 0.34,
    wid: 0.13,
    a: 1.12,
    c: 0.7,
    pow: 0.7,
    A: [0.1, 0.012, 0.26],
    B: [0.42, 0.09, 0.85],
    C: [0.9, 0.75, 0.1],
    st: 6,
    css: '#8b3df0,#250a4e',
  },
  snowcap: {
    name: 'Snowcap',
    means: `Sells ${many} or more a day`,
    why: 'It only opens on something a lot of people buy.',
    has: (d) => d.day >= many,
    n: 6,
    layers: 4,
    len: 0.29,
    wid: 0.15,
    a: 0.98,
    c: 0.15,
    pow: 0.6,
    A: [0.62, 0.55, 0.36],
    B: [0.93, 0.9, 0.82],
    C: [0.6, 0.45, 0.1],
    st: 10,
    css: '#fffaf0,#cdbf98',
  },
  fernstar: {
    name: 'Fernstar',
    get means() {
      return `Costs under ${SYM}${CHEAP}`;
    },
    get why() {
      return `It only opens on something under ${SYM}${CHEAP}.`;
    },
    has: (d) => d.price < CHEAP,
    n: 6,
    layers: 1,
    len: 0.4,
    wid: 0.07,
    a: 1.0,
    c: 1.15,
    pow: 0.75,
    A: [0.1, 0.42, 0.05],
    B: [0.68, 0.92, 0.16],
    C: [0.45, 0.02, 0.12],
    st: 6,
    tall: 1,
    css: '#c4f04a,#2f7d18',
  },
  rainbell: {
    name: 'Rainbell',
    means: 'Something warm, only when it rains',
    why: 'It only opens while it rains, and only on something warm.',
    when: 'rain',
    has: (d) => d.warm,
    n: 5,
    layers: 1,
    len: 0.4,
    wid: 0.17,
    a: 0.38,
    c: 0.75,
    pow: 0.6,
    A: [0.03, 0.12, 0.6],
    B: [0.16, 0.5, 1.0],
    C: [0.9, 0.9, 1.0],
    st: 5,
    css: '#4c9bff,#0c2f9e',
  },
  moonflower: {
    name: 'Moonflower',
    means: `A quiet find, only after dark`,
    why: `It only opens at night, on something under ${few} people a day buy.`,
    when: 'night',
    has: (d) => d.day < few,
    n: 5,
    layers: 1,
    len: 0.36,
    wid: 0.24,
    a: 1.05,
    c: 0.45,
    pow: 0.45,
    A: [0.3, 0.75, 0.68],
    B: [0.8, 1.0, 0.96],
    C: [0.98, 0.95, 0.5],
    st: 5,
    lit: 0.5,
    css: '#e4fffb,#5cc7b8',
  },
  twinflower: {
    name: 'Twinflower',
    means: 'Goes with something in your basket',
    why: 'It grew from the same shop as something in your basket.',
    has: () => true,
    n: 5,
    layers: 2,
    len: 0.31,
    wid: 0.12,
    a: 0.95,
    c: 0.85,
    pow: 0.6,
    A: [0.85, 0.07, 0.1],
    B: [1, 0.42, 0.36],
    C: [1, 0.85, 0.3],
    st: 8,
    css: '#ff8f80,#c2182f',
  },
  ghost: {
    name: 'Ghost orchid',
    means: 'No product, just a gift',
    why: 'A rare one. It hides no product at all.',
    has: () => false,
    n: 5,
    layers: 1,
    len: 0.46,
    wid: 0.06,
    a: 0.85,
    c: 1.75,
    pow: 0.7,
    A: [0.3, 0.55, 0.4],
    B: [0.9, 0.97, 0.95],
    C: [0.16, 0.42, 0.22],
    st: 2,
    tall: 1,
    lit: 0.1,
    css: '#ffffff,#9fd8bf',
  },
};
export const ORDER = Object.keys(KINDS);
export const rng = (seed) => {
  let s = (seed * 48271 + 11) % 2147483647 || 7;
  const f = () => (s = (s * 16807) % 2147483647) / 2147483647;
  f();
  f();
  return f;
};

const VS = /* glsl */ `
  attribute vec4 pt; attribute float part; attribute vec4 ip, ia, ic; attribute vec2 is;
  uniform float time, len, wid, a1, curl, pw, petals; varying vec2 vS; varying vec3 vN, vP; varying float vK, vPart, vOpen, vGlow; varying vec2 vW;
  float kOf(float l){ return smoothstep(l * .16, l * .16 + .62, ia.w); }
  vec3 petal(float t, float s, float ph, float l, float k){
    float inn = l / 4., L = len * (1. - inn * .62); float a0 = mix(.62, a1 * (1. - inn * .95), k), c = mix(-1.18, curl * (1. - inn * .5), k); c += k * sin(time * .8 + ph * 2. + ic.x * 9.) * .05; if (abs(c) < .02) c = .02;
    float r = L * (cos(a0) - cos(a0 + c * t)) / c, y = L * (sin(a0 + c * t) - sin(a0)) / c;
    float w = wid * (1. - inn * .45) * pow(max(sin(3.1416 * pow(clamp(t, 0., 1.), .72)), 0.), pw) + .012 * (1. - t) + min(.04, wid * .4) * (1. - t) * (1. - t) * (1. - t);
    w = max(w, max(r, 0.) * 3.1416 / petals * 1.6 * (1. - smoothstep(.14, .5, t)) * step(l, .5)); float wrap = 3.1416 / petals * 1.7; float ps = ph + s * wrap * (1. - t * .35) + t * 1.0; vec3 q0 = vec3(cos(ps) * max(r, 0.) * (1. + .10 * s), y, sin(ps) * max(r, 0.) * (1. + .10 * s));
    float an = a0 + c * t; vec3 R = vec3(cos(ph), 0., sin(ph)), T = vec3(-sin(ph), 0., cos(ph)), N = R * -cos(an) + vec3(0., sin(an), 0.);
    float ruf = sin(t * 13. + ph * 5.) * .018 * s * s * smoothstep(.3, 1., t); vec3 q1 = R * (r + .012) + vec3(0., y, 0.) + T * s * w + N * (s * s * w * .42 + ruf * len * 4.); return mix(q0, q1, k);
  }
  void main(){
    vec3 ax = normalize(ia.xyz), u = normalize(cross(ax, abs(ax.y) > .95 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), w = cross(u, ax); float ca = cos(ic.x * 6.28), sa = sin(ic.x * 6.28); vec3 u2 = u * ca + w * sa, w2 = w * ca - u * sa;
    vec3 p, n; float t = pt.x, s = pt.y; vS = vec2(t, s); vPart = part; float k = kOf(pt.w); vK = k; vOpen = ia.w; vGlow = ic.y; vW = vec2(pt.w, ic.w); float S = ip.w;
    if (part < .5) { p = petal(t, s, pt.z, pt.w, k); float tn = min(t, .93); vec3 a = petal(tn + .02, s, pt.z, pt.w, k) - petal(tn - .02, s, pt.z, pt.w, k), b = petal(tn, s + .05, pt.z, pt.w, k) - petal(tn, s - .05, pt.z, pt.w, k); n = normalize(cross(b, a) + 1e-7); }
    else if (part < 1.5) { float a = .12 + .34 * k * (.5 + fract(pt.w)), L = len * (.30 + .30 * fract(pt.w * 3.7)) * k; vec3 R = vec3(cos(pt.z), 0., sin(pt.z)); float rad = (t > .84 ? .011 : .0035); vec3 T = vec3(-sin(pt.z), 0., cos(pt.z)); p = R * L * t * sin(a + t * .5) + vec3(0., L * t * cos(a), 0.) + (T * cos(s * 2.094) + vec3(0., 1., 0.) * sin(s * 2.094)) * rad; n = normalize(T * cos(s * 2.094) + vec3(0., 1., 0.) * sin(s * 2.094)); }
    else if (part < 1.8) { float rr = .24 * len * t * k, a0 = mix(.50, a1, k); vec3 R = vec3(cos(pt.z), 0., sin(pt.z)); p = R * rr + vec3(0., rr * cos(a0) / max(sin(a0), .3) - .006, 0.); n = normalize(vec3(0., 1., 0.) - R * .3); }
    else if (part < 2.5) { float a0 = .9 - .2 * k, L = len * .42; float r = L * t * sin(a0) * .55 + .012, y = L * t * mix(.62, -.25, k) - .012; float ww = .05 * (1. - t) * (1. - t * .3); vec3 R = vec3(cos(pt.z), 0., sin(pt.z)), T = vec3(-sin(pt.z), 0., cos(pt.z)); float bulge = sin(t * 3.14) * .03; p = R * (r + bulge) + vec3(0., y, 0.) + T * s * ww; n = R; }
    if (part < 2.5) { p = u2 * p.x + ax * p.y + w2 * p.z; n = u2 * n.x + ax * n.y + w2 * n.z; float sw = sin(time * .9 + ic.x * 30.) * .03; p = ip.xyz + p * S + vec3(sw, 0., sw * .6) * step(is.x, 9.); }
    else { // the vine it hangs from, or the stem it stands on, and a few long leaves
      float sg = sign(is.x), L = abs(is.x); vec3 p0 = ip.xyz - ax * .01 * S, p1 = ip.xyz - ax * min(.55, L * .5) * S, p2 = ip.xyz + vec3(ic.z * .5, is.x, ic.z * -.35); float q = part < 3.5 ? t : pt.w; vec3 c = mix(mix(p0, p1, q), mix(p1, p2, q), q), d = normalize(mix(p1 - p0, p2 - p1, q) + 1e-5);
      vec3 e = normalize(cross(d, vec3(.31, .2, .93))), f = cross(d, e); float sw = sin(time * .9 + ic.x * 30.) * .03 * (1. - q); c += vec3(sw, 0., sw * .6);
      if (part < 3.5) { n = e * cos(s * 2.094) + f * sin(s * 2.094); p = c + n * (.010 + .007 * q) * mix(1., S, .6); }
      else { vec3 o = e * cos(pt.z) + f * sin(pt.z); float LL = .34 * mix(1., S, .7); vec3 b = c + o * LL * t * (1. - .25 * t) + vec3(0., -1., 0.) * LL * .75 * t * t + vec3(0., LL * .35 * t, 0.); vec3 side = normalize(cross(o, vec3(0., 1., 0.)) + 1e-5); p = b + side * s * .045 * sin(3.1416 * pow(t, .6)) * mix(1., S, .7); n = normalize(cross(side, o) + vec3(0., .2, 0.)); } }
    vN = n; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const FS = /* glsl */ `
  uniform sampler2D noise; uniform float time, lit; uniform vec3 A, B, C, day; varying vec2 vS, vW; varying vec3 vN, vP; varying float vK, vPart, vOpen, vGlow; ${FINISH}
  void main(){
    vec3 n = normalize(vN), v = normalize(eye - vP); if (dot(n, v) < 0.) n = -n; vec3 al; float t = vS.x, s = vS.y, tr = 0., em = 0.;
    vec3 L = normalize(vec3(.25, .9, .2)); float d = max(dot(n, L), 0.) * .92 + .16, back = pow(max(dot(-n, L), 0.), .8);
    if (vPart < .5) { float ve = .5 + .5 * sin(s * 26. + sin(t * 9.) * 1.2); float gr = t + (texture2D(noise, vec2(s * .4, t * .15) + vW.x * .3).g - .5) * .35 - .18 * (1. - abs(s)); al = mix(C, mix(A, B, smoothstep(.18, .92, gr)), smoothstep(.0, .30, t)); al = mix(al, A * .8, exp(-s * s * 60.) * .45 * smoothstep(1., .3, t)); al *= .80 + .24 * ve + .16 * texture2D(noise, vS * vec2(.35, .8) + vW.x).r; al = mix(al, al * 1.25, smoothstep(.6, 1., abs(s))); tr = .55; vec3 green = mix(vec3(.10, .19, .055), vec3(.34, .42, .15), t); al = mix(mix(green, al, .22 + .5 * smoothstep(.55, 1., t)), al, smoothstep(.0, .45, vK)); em = smoothstep(.5, 0., t); }
    else if (vPart > 1.5 && vPart < 1.8) { al = mix(C * .8, A, t * .8); tr = .5; }
    else if (vPart < 1.5) { al = t > .82 ? vec3(1., .68, .18) : mix(A, vec3(.9, .9, .6), .6); tr = .4; }
    else if (vPart < 3.5) { al = mix(vec3(.075, .14, .04), vec3(.13, .17, .06), t); }
    else { al = mix(vec3(.035, .10, .028), vec3(.09, .19, .05), abs(s)) * (.75 + .5 * texture2D(noise, vP.xz * .7 + vP.y).r); tr = .35; }
    al = pow(al, vec3(1.25)); vec3 l = mix(day * vec3(1., .99, .94) * mix(vec3(1.), vec3(1.2, .96, .62), gold), vec3(.055, .085, .12), night); float ao = vPart < .5 ? mix(1., mix(.22, 1., smoothstep(.05, .62, t)) * mix(.86, 1.04, smoothstep(0., .7, abs(s))) * (1. - .10 * (3. - vW.x)), vK) : 1.;
    vec3 c = al * l * (d + back * tr * 1.3) * 1.7 * ao; float sp = pow(max(dot(reflect(-v, n), L), 0.), 22.); c += l * sp * .10; float rim = pow(1. - max(dot(n, v), 0.), 2.5); c += al * l * rim * .5;
    float self = lit * mix(.35, 1., night) + night * .30; if (vPart < 1.8) c += al * self * (.35 + .8 * smoothstep(0., .4, vK)) * (.75 + .25 * sin(time * 1.3 + vP.y * 4.)); // some give off light, all do a little at night
    if (vPart < .5 && vOpen < .995) { float seam = pow(abs(s), 6.) * .7 + smoothstep(.72, 1., t); c += vec3(1., .74, .36) * seam * (1. - vK) * vGlow * mix(.55, .95, night) * (.65 + .35 * sin(time * 2.1 + vP.x * 5.)); } // light leaking from a closed bud
    if (vPart < 1.5) c += mix(B, vec3(1., .9, .6), .5) * em * vK * max(vGlow - 1., 0.) * 1.6; // the moment it opens
    c *= vW.y; gl_FragColor = vec4(film(mist(c, vP)), 1.); }`;
function shape(K) {
  const pt = [],
    part = [],
    ix = [];
  const grid = (nu, nv, f, k) => {
    const o = part.length;
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        pt.push(...f(i / nu, (j / nv) * 2 - 1));
        part.push(k);
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = o + i * (nv + 1) + j;
        ix.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2);
      }
  };
  for (let l = 0; l < K.layers; l++) {
    const m = Math.max(3, K.n - l);
    for (let i = 0; i < m; i++) {
      const f = ((i + (l % 2) * 0.5) / m) * TAU + l * 0.35;
      grid(l ? 6 : K.wid > 0.16 ? 11 : 8, K.wid > 0.16 ? 6 : 4, (t, s) => [1 - (1 - t) ** 1.5, s, f, l], 0);
    }
  }
  const tube = (n, f, k) => {
    const o = part.length;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < 3; j++) {
        pt.push(...f(i / n, j));
        part.push(k);
      }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++) {
        const a = o + i * 3 + j,
          b = o + i * 3 + ((j + 1) % 3);
        ix.push(a, a + 3, b, b, a + 3, b + 3);
      }
  };
  for (let i = 0; i < K.st; i++) tube(6, (t, s) => [t, s, i * 2.4, (i * 0.618) % 1], 1);
  for (let i = 0; i < 5; i++) grid(3, 2, (t, s) => [t, s, (i / 5) * TAU, 0], 2);
  tube(12, (t, s) => [t, s, 0, 0], 3);
  grid(1, 12, (t, s) => [t, s, s * Math.PI, 0], 1.65);
  [0.12, 0.3, 0.52].forEach((q, i) => grid(5, 2, (t, s) => [t, s, i * 2.2, q], 4));
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('pt', new THREE.Float32BufferAttribute(pt, 4));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(ix);
  return g;
}
/** Every place a bud can grow this visit. */
function spots(info) {
  const l = [],
    R = rng(9),
    up = new THREE.Vector3(0, 1, 0);
  const hang = (u, r, out, dz) => {
    const a = th(u),
      z = h(u),
      er = [Math.cos(a), Math.sin(a)],
      s = out ? 1 : -1;
    const pos = V(er[0] * r, er[1] * r, z + dz),
      ax = new THREE.Vector3(er[0] * s, -0.42, -er[1] * s).normalize(),
      k = r + s * 1.45;
    l.push({
      pos,
      ax,
      stem: Math.max(0.6, h(u + 1) - 0.55 - z - dz),
      stand: {
        x: er[0] * k,
        y: er[1] * k,
        z,
        u,
        zone: 'ramp',
        face: Math.atan2(-er[0] * s, er[1] * s),
        pitch: Math.atan2(dz - 1.62, 1.45) - 0.03,
      },
      where: 'ramp',
    });
  };
  // between the show windows, and between the gardens further up
  for (const u of [...SHOP_U.map((c) => c + 0.0407), 1.087, 1.255, 1.42, 1.587, 1.755])
    hang(u, RO - 0.8, false, 1.62 + R() * 0.16);
  for (let u = 0.3; u < WALK_TOP - 0.05; u += 0.105) {
    const q = u + (R() - 0.5) * 0.03;
    if (BRIDGE.some((b) => Math.abs(q - b) < 0.05)) continue;
    hang(q, RI + 0.42, true, 1.72 + R() * 0.18);
  }
  for (const [x, y, r] of info.beds) {
    const s0 = { zone: 'ground', x, y, u: uAt(x, y, 0.5), z: 0 };
    if (r < 0.85 || Math.hypot(x, y) > 11.2) continue;
    const z = 1.02 + R() * 0.18;
    let best = null;
    for (let i = 0; i < 12; i++) {
      const f = (i / 12) * TAU,
        D = r * 0.7 + 0.75,
        X = x + Math.cos(f) * D,
        Y = y + Math.sin(f) * D,
        q = step({ ...s0, x: X, y: Y }, 0, 0);
      if (Math.hypot(q.x - X, q.y - Y) > 0.05 || q.zone !== 'ground' || Math.hypot(X, Y) > 9.4) continue;
      if (info.beds.some((b) => b[0] !== x && Math.hypot(b[0] - X, b[1] - Y) < b[2] * 0.7 + 0.25)) continue;
      const v = Math.hypot(X - 0.5, Y + 4);
      if (!best || v < best.v) best = { v, X, Y, f };
    }
    if (!best) continue;
    const e = r * 0.42,
      fx = x + Math.cos(best.f) * e,
      fy = y + Math.sin(best.f) * e,
      dist = Math.hypot(best.X - fx, best.Y - fy);
    l.push({
      pos: V(fx, fy, z),
      ax: new THREE.Vector3(Math.cos(best.f), 0.75, -Math.sin(best.f)).normalize(),
      stem: -z,
      stand: {
        ...s0,
        x: best.X,
        y: best.Y,
        u: uAt(best.X, best.Y, 0.5),
        face: Math.atan2(-Math.cos(best.f), Math.sin(best.f)),
        pitch: Math.atan2(z - 1.62, dist),
      },
      where: 'ground',
    });
  }
  {
    const c = Math.cos(FALL),
      s = Math.sin(FALL);
    for (const t of [-2.55, 2.6]) {
      const q = 15.2,
        x = c * q - s * t,
        y = s * q + c * t,
        k = Math.sign(t),
        nx = s * k,
        ny = -c * k;
      l.push({
        pos: V(x, y, 1.05),
        ax: new THREE.Vector3(nx, -0.3, -ny).normalize(),
        stem: 1.5,
        stand: {
          x: x + nx * 1.5,
          y: y + ny * 1.5,
          z: -0.5,
          u: 0.5,
          zone: 'ground',
          face: Math.atan2(-nx, ny),
          pitch: 0,
        },
        where: 'cave',
      });
    }
  }
  return l;
}
/** Leaves of the big plants must not stand between you and a flower. */
function clearView(l, plants) {
  const p = plants[0]?.geometry.attributes.position.array;
  if (!p) return l;
  const eyes = l.map((s) => V(s.stand.x, s.stand.y, s.stand.z + 1.62)),
    dirs = l.map((s, i) => s.pos.clone().sub(eyes[i])),
    len = dirs.map((d) => d.length()),
    hits = l.map(() => 0);
  dirs.forEach((d) => d.normalize());
  for (let k = 0; k < p.length; k += 3)
    for (let i = 0; i < l.length; i++) {
      const dx = p[k] - eyes[i].x,
        dy = p[k + 1] - eyes[i].y,
        dz = p[k + 2] - eyes[i].z;
      if (Math.abs(dx) > 2.2 || Math.abs(dy) > 2.2 || Math.abs(dz) > 2.2) continue;
      const t = dx * dirs[i].x + dy * dirs[i].y + dz * dirs[i].z;
      if (t < 0.12 || t > len[i] + 0.12) continue;
      const r2 = dx * dx + dy * dy + dz * dz - t * t,
        R = 0.05 + (0.34 * t) / len[i];
      if (r2 < R * R) hits[i]++;
    }
  const ok = l.filter((s, i) => hits[i] < 3);
  return ok.length > 24
    ? ok
    : l
        .map((s, i) => [hits[i], s])
        .sort((a, b) => a[0] - b[0])
        .slice(0, 26)
        .map((x) => x[1]);
}
export function buildFlora(scene, info, visit, plants) {
  const all = clearView(spots(info), plants),
    R = rng(visit.seed),
    free = all
      .map((s) => [R(), s])
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1]),
    buds = [],
    used = new Set(),
    take = (list) => {
      const l = list.filter((d) => !used.has(d.id)),
        t = l.length ? l : list;
      if (!t.length) return null;
      const d = t[Math.floor(R() * t.length)];
      used.add(d.id);
      return d;
    };
  const add = (kind, d, spot?) => {
    const s = spot || free.shift();
    if (!s || (!d && kind !== 'ghost')) return null;
    const b = { kind, d, ...s, open: 0, seed: R(), scale: 1.0 + R() * 0.25, glow: 1, dim: 1, i: buds.length };
    buds.push(b);
    return b;
  };
  const by = (k) => STOCK.filter(KINDS[k].has);
  // how many of each: what is true today decides, chance only decides where they hang
  for (const d of by('sunfall')) if (R() < 0.8 || !visit.n) add('sunfall', used.add(d.id) && d);
  for (const d of by('nightwell').slice(0, 3)) add('nightwell', d);
  for (let i = 0; i < 4; i++) add('snowcap', take(by('snowcap')));
  for (let i = 0; i < (R() < 0.5 ? 4 : 3); i++) add('fernstar', take(by('fernstar')));
  for (let i = 0; i < 3; i++) add('moonflower', take(by('moonflower')));
  for (let i = 0; i < 2; i++) add('rainbell', take(by('rainbell')));
  if (R() < 0.18) add('ghost', null);
  // one easy one close to where you come in
  {
    const first = buds.find((b) => b.kind === (visit.n ? 'snowcap' : 'sunfall')) || buds[0],
      near = all
        .filter((s) => s.where === 'ground')
        .sort((a, b) => Math.hypot(a.stand.x + 0.6, a.stand.y + 9.5) - Math.hypot(b.stand.x + 0.6, b.stand.y + 9.5))[0];
    if (first && near) {
      const other = buds.find((b) => b.pos === near.pos);
      if (other && other !== first)
        for (const k of ['pos', 'ax', 'stem', 'stand', 'where']) [other[k], first[k]] = [first[k], other[k]];
      else if (!other) Object.assign(first, near);
    }
  }
  // the ones you opened on earlier visits stand round the pool
  const garden = [],
    place = (i) => {
      const f0 = Math.atan2(-11.9 - 5.4 * Math.sin(FALL), -0.6 - 5.4 * Math.cos(FALL)),
        k = i % 34,
        side = k % 2 ? 1 : -1,
        f = f0 + side * (0.1 + Math.ceil(k / 2) * 0.105) + (i > 33 ? 0.05 : 0),
        q = rng(i + 31),
        r = poolR(f) + 0.2 + q() * 0.3 + (i > 33 ? 0.2 : 0),
        x = 5.4 * Math.cos(FALL) + Math.cos(f) * r,
        y = 5.4 * Math.sin(FALL) + Math.sin(f) * r,
        z = 0.55 + q() * 0.62;
      return {
        pos: V(x, y, z),
        ax: new THREE.Vector3(Math.cos(f) * 0.8, 0.9, -Math.sin(f) * 0.8).normalize(),
        stem: -z - 0.1,
        seed: q(),
        f,
        x,
        y,
      };
    };
  const plant = (rec, grown = true) => {
    const p = place(garden.length),
      g = {
        ...p,
        kind: rec.k,
        rec,
        open: 1,
        scale: 0.62 + rng(garden.length + 7)() * 0.26,
        s1: 1,
        grow: grown ? 1 : 0,
        glow: 1,
        dim: 1,
        garden: true,
      };
    garden.push(g);
    dirty = true;
    return g;
  };
  let dirty = true;
  const meshes = {},
    MAX = 60;
  for (const k of ORDER) {
    const K = KINDS[k],
      g = shape(K);
    for (const n of ['ip', 'ia', 'ic', 'is']) {
      const s = n === 'is' ? 2 : 4;
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
    }
    g.instanceCount = 0;
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: {
          ...U,
          len: { value: K.len },
          wid: { value: K.wid },
          a1: { value: K.a },
          curl: { value: K.c },
          pw: { value: K.pow },
          petals: { value: K.n },
          lit: { value: K.lit || 0.0 },
          A: { value: new THREE.Vector3(...K.A) },
          B: { value: new THREE.Vector3(...K.B) },
          C: { value: new THREE.Vector3(...K.C) },
          day: { value: new THREE.Vector3(0.62, 0.64, 0.62) },
        },
        vertexShader: VS,
        fragmentShader: FS,
        side: THREE.DoubleSide,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 2;
    scene.add(m);
    meshes[k] = m;
  }
  const write = (cam) => {
    for (const k of ORDER) {
      const g = meshes[k].geometry,
        { ip, ia, ic, is } = g.attributes;
      let n = 0;
      const put = (f) => {
        if (n >= MAX || (cam && f.pos.distanceToSquared(cam) > (f.garden ? 900 : 1300))) return;
        const s = f.scale * (f.grow ?? 1);
        ip.setXYZW(n, f.pos.x, f.garden ? f.pos.y * (0.2 + 0.8 * (f.grow ?? 1)) : f.pos.y, f.pos.z, Math.max(0.001, s));
        ia.setXYZW(n, f.ax.x, f.ax.y, f.ax.z, f.open);
        ic.setXYZW(n, f.seed, f.glow, f.seed - 0.5, f.dim);
        is.setXY(n, f.stem * (f.garden ? 0.2 + 0.8 * (f.grow ?? 1) : 1), 0);
        n++;
      };
      for (const b of buds) if (b.kind === k) put(b);
      for (const b of garden) if (b.kind === k) put(b);
      g.instanceCount = n;
      meshes[k].visible = n > 0;
      ip.needsUpdate = ia.needsUpdate = ic.needsUpdate = is.needsUpdate = true;
    }
  };
  return {
    buds,
    garden,
    plant,
    meshes,
    all,
    /** A twin grows near you when the basket gives it something to match. */
    twin(cart, near) {
      if (buds.some((b) => b.kind === 'twinflower' && !b.open)) return null;
      const shops = new Set(cart.map((id) => STOCK.find((d) => d.id === id)?.shop)),
        d = take(STOCK.filter((x) => shops.has(x.shop) && !cart.includes(x.id) && !used.has(x.id)));
      if (!d || !free.length) return null;
      free.sort((a, b) => a.pos.distanceTo(near) - b.pos.distanceTo(near));
      const k = free.findIndex((s) => s.pos.distanceTo(near) > 2.5);
      const b = add('twinflower', d, free.splice(Math.max(0, k), 1)[0]);
      if (b) {
        b.grow = 0;
      }
      return b;
    },
    /** A new closed flower near you, of a kind that can open right away. */
    sprout(near) {
      const kinds = ['sunfall', 'fernstar', 'snowcap'].filter((k) => by(k).some((d) => !used.has(d.id))),
        k = kinds[Math.floor(Math.random() * kinds.length)] ?? 'snowcap',
        spot = free
          .filter((s) => s.pos.distanceTo(near) > 2.5)
          .sort((a, b) => a.pos.distanceTo(near) - b.pos.distanceTo(near))[0];
      if (!spot) return null;
      free.splice(free.indexOf(spot), 1);
      const b = add(k, take(by(k)), spot);
      if (b) b.grow = 0;
      return b;
    },
    why(b) {
      const K = KINDS[b.kind];
      return K.when === 'night' && U.night.value < 0.5
        ? 'night'
        : K.when === 'rain' && U.wet.value < 0.3
          ? 'rain'
          : null;
    },
    step(dt, cam, near = 1) {
      for (const f of buds) {
        if (f.grow !== undefined && f.grow < 1) f.grow = Math.min(1, f.grow + dt * 0.6);
        if (f.opening) {
          f.t += dt;
          const q = f.t / f.T;
          f.open =
            q < 0.3 ? 0.1 * Math.abs(Math.sin(q * 34)) * (0.4 + q * 2) : clamp(0.06 + (q - 0.3) / 0.7, 0, 1) ** 1.35;
          f.glow = 1 + 1.6 * Math.max(0, 1 - Math.abs(q - 0.55) * 2.4);
          if (q >= 1) {
            f.opening = false;
            f.open = 1;
            f.glow = 1;
          }
        }
        f.dim = f.hot ? 1 / Math.max(0.3, U.expo.value) ** 0.62 : 1;
        if (!f.open) f.glow = near;
      }
      for (const g of garden) {
        if (g.grow < 1) g.grow = Math.min(1, g.grow + dt * 0.35);
        g.glow = g.cheaper ? 1.55 + 0.45 * Math.sin(U.time.value * 2.2) : 1;
      }
      write(cam);
    },
  };
}
