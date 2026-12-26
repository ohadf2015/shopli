// Where the shoppers go: up and down the ramp, in and out of shops, to the railings, the glass bridge and the benches.
import * as THREE from 'three';
import { RI, RO, BRIDGE, WALK_TOP, FALL, th, uAt, h, clamp, lerp, angTo, step, poolR } from './core';
import { Person, footShadows } from './people';
import { U } from './world';
const BEDS = [];
let probe;
export function setGround(info) {
  info.beds.forEach(([x, y, r]) => BEDS.push([x, y, r * 0.8 + 0.25]));
  probe = info.probe;
}
const dec = (v) => {
  const q = v / 255;
  return q * q * q * 24;
};
/** Light on the floor at a place, read from the calculated daylight. */
export function floorLight(s, out) {
  const { gn, un } = probe,
    nk = U.night.value,
    mix = (k0, i, j, w, f, g) => {
      const a = probe[k0],
        b = probe[k0 + 'N'];
      for (let c = 0; c < 3; c++) {
        const at = (x, y) => {
          const k = (y * w + x) * 3 + c;
          return nk <= 0 ? dec(a[k]) : dec(a[k]) * (1 - nk) + dec(b[k]) * 1.7 * nk;
        };
        out.setComponent(
          c,
          (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g,
        );
      }
      return out;
    };
  if (s.zone === 'ground') {
    const x = clamp(((s.x + 18) / 36) * (gn - 1), 0, gn - 1.01),
      y = clamp(((s.y + 18) / 36) * (gn - 1), 0, gn - 1.01);
    return mix('ground', x | 0, y | 0, gn, x % 1, y % 1);
  }
  const r = Math.hypot(s.x, s.y),
    k = r < 12.6 ? clamp((r - 10.8) / 1.8, 0, 0.999) : clamp(1 + (r - 12.6) / 2.9, 1, 1.999),
    u = clamp(s.u * 40, 0, un - 1.01);
  return mix('ramp', u | 0, k | 0, un, u % 1, k % 1);
}
// --- finding a way on the ground floor
const N = 84,
  S = 0.42,
  solid = new Uint8Array(N * N);
let ready = false;
const PC = [5.4 * Math.cos(FALL), 5.4 * Math.sin(FALL)],
  cell = (v) => clamp(Math.round(v / S + N / 2), 0, N - 1),
  un = (i) => (i - N / 2) * S;
export function free(x, y) {
  const q = step({ zone: 'ground', x, y, u: 0.5, z: 0 }, 0, 0);
  if (Math.hypot(q.x - x, q.y - y) > 0.06) return false;
  const c = x * Math.cos(FALL) + y * Math.sin(FALL);
  if (Math.hypot(x - PC[0], y - PC[1]) < poolR(Math.atan2(y - PC[1], x - PC[0])) + 0.9 && c < 9.6) return false;
  return (
    !BEDS.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) && !BENCH.some((b) => Math.hypot(x - b[0], y - b[1]) < 1.05)
  );
}
export const BENCH = [
  [-5.6, -2.2, 1.25],
  [2.9, -4.4, 0.22],
  [-3, 6.9, 2.7],
];
const los = (a, b) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
  for (let i = 1; i < n; i++)
    if (solid[cell(lerp(a[1], b[1], i / n)) * N + cell(lerp(a[0], b[0], i / n))]) return false;
  return true;
};
function ground(ax, ay, bx, by) {
  if (!ready) {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) solid[j * N + i] = free(un(i), un(j)) ? 0 : 1;
    ready = true;
  }
  const near = (x, y) => {
    let best = 0,
      bd = 1e9;
    const ci = cell(x),
      cj = cell(y);
    for (let j = Math.max(0, cj - 6); j <= Math.min(N - 1, cj + 6); j++)
      for (let i = Math.max(0, ci - 6); i <= Math.min(N - 1, ci + 6); i++)
        if (!solid[j * N + i]) {
          const d = (un(i) - x) ** 2 + (un(j) - y) ** 2;
          if (d < bd) {
            bd = d;
            best = j * N + i;
          }
        }
    return best;
  };
  const s = near(ax, ay),
    e = near(bx, by),
    from = new Int32Array(N * N).fill(-1),
    cost = new Float32Array(N * N).fill(1e9),
    open = [[0, s]];
  cost[s] = 0;
  from[s] = s;
  while (open.length) {
    let m = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
    const [, c] = open.splice(m, 1)[0];
    if (c === e) break;
    const ci = c % N,
      cj = (c / N) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const i = ci + di,
          j = cj + dj;
        if ((!di && !dj) || i < 0 || j < 0 || i >= N || j >= N || solid[j * N + i]) continue;
        const n = j * N + i,
          k = cost[c] + (di && dj ? 1.414 : 1);
        if (k < cost[n]) {
          cost[n] = k;
          from[n] = c;
          open.push([k + Math.hypot(i - (e % N), j - ((e / N) | 0)), n]);
        }
      }
  }
  if (from[e] < 0) return [[bx, by]];
  const p = [];
  for (let c = e; c !== s; c = from[c]) p.push([un(c % N), un((c / N) | 0)]);
  p.reverse();
  p.push([bx, by]);
  const out = [];
  let a = [ax, ay];
  for (let i = 0; i < p.length;) {
    let j = i;
    while (j + 1 < p.length && los(a, p[j + 1])) j++;
    out.push(p[j]);
    a = p[j];
    i = j + 1;
  }
  return out;
}
const FOOT = [11.7 * Math.cos(th(-0.018)), 11.7 * Math.sin(th(-0.018))],
  pt = (r, u) => ({ x: r * Math.cos(th(u)), y: r * Math.sin(th(u)), z: h(u), u, zone: 'ramp' });
/** Points to walk through from one spot to another. */
export function route(a, b, lane = 11.9) {
  const g = (l) => l.map(([x, y]) => ({ x, y, z: 0, u: uAt(x, y, 0.5), zone: 'ground' })),
    out = [],
    // the last step keeps which way to face
    toEnd = (l) => (l.length && b.zone === 'ground' ? [...l.slice(0, -1), { ...l[l.length - 1], ...b }] : l);
  const up = (u0, u1) => {
    const n = Math.max(1, Math.ceil(Math.abs(u1 - u0) / 0.018));
    for (let i = 1; i < n; i++)
      out.push(pt(lane + 0.25 * Math.sin((u0 + ((u1 - u0) * i) / n) * 40 + lane * 9), u0 + ((u1 - u0) * i) / n));
  };
  const ag = a.zone === 'ground',
    bg = b.zone === 'ground';
  if (ag && bg) return toEnd(g(ground(a.x, a.y, b.x, b.y)));
  if (ag) {
    out.push(...g(ground(a.x, a.y, FOOT[0], FOOT[1])));
    up(0.002, b.u);
    out.push({ ...b });
    return out;
  }
  if (Math.hypot(a.x, a.y) > RO - 0.2) out.push(pt(RO - 0.7, a.u));
  if (bg) {
    up(a.u, 0.002);
    out.push(...g([FOOT]), ...toEnd(g(ground(FOOT[0], FOOT[1], b.x, b.y))));
    return out;
  }
  up(a.u, b.u);
  if (Math.hypot(b.x, b.y) > RO - 0.2) out.push(pt(RO - 0.7, b.u));
  out.push({ ...b });
  return out;
}
const shopAt = (u, back, side, z) => {
  const a = th(u),
    c = Math.cos(a),
    s = Math.sin(a);
  return {
    x: c * (RO + back) + s * side,
    y: s * (RO + back) - c * side,
    z,
    u,
    zone: z < 0.2 ? 'ground' : 'ramp',
    face: Math.atan2(c, -s),
    a,
  };
};
const heading = (dx, dy) => Math.atan2(dx, -dy);
export class Crowd {
  wanted: (shop: number) => any;
  shops: any[];
  list: any[];
  spots: any[];
  shadow: THREE.InstancedMesh;
  near: any;
  /** The shop you are in. */
  at = -1;
  constructor(scene, n, shops, wanted) {
    this.wanted = wanted;
    this.shops = shops;
    this.list = [];
    this.spots = [];
    const add = (o) => this.spots.push({ who: null, ...o });
    shops.forEach((s, i) => {
      for (const side of [-1.72, 1.72])
        add({
          kind: 'browse',
          shop: i,
          ...shopAt(s.u, 1.62 + (i % 3) * 0.12, side * 1.12, s.z),
          face: heading(-Math.sin(s.a) * side, Math.cos(s.a) * side),
        });
      for (const side of [-2.35, 2.35]) add({ kind: 'shelf', shop: i, ...shopAt(s.u, 3.35, side, s.z) });
    });
    for (let u = 0.4; u < WALK_TOP - 0.1; u += 0.11) {
      if (Math.abs(u - BRIDGE[0]) < 0.03 || Math.abs(u - BRIDGE[1]) < 0.03) continue;
      const a = th(u);
      add({ kind: 'rail', ...pt(RI + 1.02, u), face: heading(-Math.cos(a), -Math.sin(a)) });
    }
    for (let i = 0; i < 7; i++) {
      const u = 0.2 + i * 0.04 + (i % 2) * 0.012,
        a = th(u);
      add({ kind: 'rail', front: true, ...pt(RI + 1.02, u), face: heading(-Math.cos(a), -Math.sin(a)) });
    }
    BENCH.forEach(([x, y, a], b) => {
      for (const s of [-0.45, 0.45]) {
        const inward = heading(-x + 2, -y + 3),
          f = [0, 1]
            .map((k) => heading(-Math.sin(a) * (k ? 1 : -1), Math.cos(a) * (k ? 1 : -1)))
            .sort((p, q) => Math.abs(angTo(p, inward)) - Math.abs(angTo(q, inward)))[0];
        add({
          kind: 'sit',
          bench: b,
          x: x + s * Math.cos(a) + Math.sin(f) * 0.12,
          y: y + s * Math.sin(a) - Math.cos(f) * 0.12,
          z: 0,
          u: 0.5,
          zone: 'ground',
          face: f,
        });
      }
    });
    for (const [x, y] of [
      [0.4, -1.2],
      [-1.6, 1.2],
      [3.6, -2.2],
    ])
      add({ kind: 'pool', x, y, z: 0, u: 0.5, zone: 'ground', face: heading(PC[0] - x, PC[1] - y) });
    this.shadow = footShadows(n + 1);
    scene.add(this.shadow);
    for (let i = 0; i < n; i++) {
      const p = new Person(i);
      scene.add(p.mesh);
      const w = {
        p,
        i,
        x: 0,
        y: 0,
        z: 0,
        u: 0,
        zone: 'ramp',
        head: 0,
        path: [],
        lane: 11.5 + (i % 5) * 0.32,
        pace: 0.86 + (i % 7) * 0.045,
        slow: i % 3 === 0,
        t: 0,
        hello: 0,
        spot: null,
        v: 0,
      };
      this.list.push(w);
      const s = i < 5 ? this.spots.find((q) => q.front && !q.who) : this.pick(w, i < n * 0.62);
      if (i < 5) {
        s.who = w;
        w.spot = s;
      }
      if (!s) continue;
      Object.assign(w, { x: s.x, y: s.y, z: s.z, u: s.u, zone: s.zone, head: s.face });
      this.arrive(w);
      w.t *= Math.random() * 1.2;
      p.play((w as any).clip);
      p.old = null;
      p.mix = 1;
      if (i >= n * 0.62) {
        w.spot.who = null;
        w.spot = null;
        // most of them stroll past the shops, a few are on the gallery
        const f = (i * 0.618) % 1,
          a = th(0.5 + f * 0.48),
          q =
            i % 4
              ? { x: Math.cos(a) * w.lane, y: Math.sin(a) * w.lane, z: 0, u: 0.5 + f * 0.48, zone: 'ground' }
              : pt(w.lane, 0.45 + f);
        Object.assign(w, q);
        this.next(w);
      }
    }
  }
  /** People who stay where they are: on the glass bridges and at the upper railings. */
  still(scene, bridges) {
    const put = (o, clip) => {
      const i = this.list.length,
        p = new Person(i * 5 + 3);
      scene.add(p.mesh);
      this.list.push({
        p,
        i,
        path: [],
        lane: 12,
        pace: 1,
        v: 0,
        hello: 0,
        spot: null,
        state: 'stay',
        t: 1e9,
        clip,
        u: 2.4,
        zone: 'ramp',
        ...o,
        head: o.face,
      });
    };
    bridges.forEach((b, k) => {
      const L = (f, s) => {
        const dx = b.b[0] - b.a[0],
          dy = b.b[1] - b.a[1],
          l = Math.hypot(dx, dy);
        return {
          x: lerp(b.a[0], b.b[0], f) - (dy / l) * s,
          y: lerp(b.a[1], b.b[1], f) + (dx / l) * s,
          z: lerp(b.a[2], b.b[2], f),
          u: b.ua,
        };
      };
      const a = L(0.42, 0.45),
        c = L(0.42 + 0.075, 0.42);
      if (k === 0) {
        put({ ...a, face: heading(c.x - a.x, c.y - a.y) }, 'talk');
        put({ ...c, face: heading(a.x - c.x, a.y - c.y) }, 'listen');
      } else put({ ...a, face: heading(-a.x, -a.y) }, 'phone');
    });
    for (const [u, clip] of [
      [2.62, 'look'],
      [2.66, 'bag'],
      [3.55, 'phone'],
      [4.4, 'look'],
    ]) {
      const a = th(u);
      put(
        { x: Math.cos(a) * 11.02, y: Math.sin(a) * 11.02, z: h(u), u, face: heading(-Math.cos(a), -Math.sin(a)) },
        clip,
      );
    }
    const m = footShadows(this.list.length);
    scene.remove(this.shadow);
    this.shadow = m;
    scene.add(m);
  }
  pick(w, any?: boolean) {
    const l = this.spots.filter(
      (s) =>
        !s.who &&
        s !== w.last &&
        !(s.kind === 'browse' && s.shop === this.at) &&
        (any ||
          s.shop !== undefined ||
          Math.abs((s.zone === 'ground' ? 0 : s.u) - (w.zone === 'ground' ? 0 : w.u)) < 0.75),
    );
    if (!l.length) return null;
    let s;
    const r = Math.random();
    const want = r < 0.6 ? 'browse' : r < 0.78 ? 'shelf' : r < 0.86 ? 'rail' : r < 0.95 ? 'sit' : 'pool';
    const m = l.filter((q) => q.kind === want);
    s = (m.length ? m : l)[Math.floor(Math.random() * (m.length || l.length))];
    s.who = w;
    w.spot = s;
    return s;
  }
  next(w) {
    if (w.spot) {
      w.last = w.spot;
      w.spot.who = null;
      w.spot = null;
    }
    const s = this.pick(w);
    if (!s) {
      w.t = 3;
      return;
    }
    w.path = route(w.last?.via ? w.last.via : w, s.via || s, w.lane);
    if (w.last?.via) w.path.unshift({ ...w.last.via });
    if (s.via) w.path.push({ ...s, via: null });
    w.state = 'walk';
    w.item = s.shop !== undefined ? this.wanted(s.shop) : null;
  }
  arrive(w) {
    const s = w.spot,
      k = s.kind;
    w.state = 'stay';
    w.path = [];
    w.t = k === 'sit' ? 18 + Math.random() * 16 : 6 + Math.random() * 9;
    w.face = s.face;
    const r = Math.random();
    w.clip =
      k === 'sit'
        ? 'sit'
        : k === 'browse'
          ? r < 0.4
            ? 'think'
            : r < 0.75
              ? 'look'
              : 'idle'
          : k === 'shelf'
            ? r < 0.6
              ? 'look'
              : 'think'
            : r < 0.35
              ? 'phone'
              : r < 0.6
                ? 'look'
                : r < 0.8
                  ? 'bag'
                  : 'idle';
    const mate =
      k === 'rail' &&
      this.list.find(
        (q) => q !== w && q.state === 'stay' && q.spot?.kind === 'rail' && Math.abs(q.u - w.u) < 0.09 && !q.mate,
      );
    if (mate) {
      w.mate = mate;
      mate.mate = w;
      w.clip = 'talk';
      mate.clip = 'listen';
      mate.t = w.t;
    }
  }
  greet(w, me) {
    w.hello = 3.4;
    w.face0 = heading(me.x - w.x, me.y - w.y);
  }
  step(dt, me, eye, frustum) {
    const L = new THREE.Vector3(),
      M = new THREE.Matrix4();
    let k = 0;
    this.near = null;
    this.at = me.at ?? -1;
    let nd = 1.7;
    for (const w of this.list) {
      const p = w.p;
      let clip,
        rate = 1,
        want = w.head,
        look = 0;
      const dx = me.x - w.x,
        dy = me.y - w.y,
        dz = me.z - w.z,
        d = Math.hypot(dx, dy, dz);
      if (w.hello > 0) {
        w.hello -= dt;
        want = w.face0;
        clip = w.hello > 0.9 ? 'wave' : 'idle';
        w.v = 0;
      } else if (w.state === 'walk') {
        const full = p.speed(w.slow ? 'stroll' : 'walk') * w.pace;
        let v = full;
        const n = w.path[0];
        if (!n) {
          this.arrive(w);
          continue;
        }
        // give way to you and to each other
        for (const q of [me, ...this.list])
          if (q !== w) {
            const ax = q.x - w.x,
              ay = q.y - w.y,
              l = Math.hypot(ax, ay);
            if (l < 1.05 && Math.abs(q.z - w.z) < 1) {
              const ahead = ax * Math.sin(w.head) - ay * Math.cos(w.head);
              if (ahead > 0.2) {
                const side = ax * Math.cos(w.head) + ay * Math.sin(w.head) > 0 ? -1 : 1;
                w.side = clamp((w.side || 0) + side * dt * 1.6, -0.6, 0.6);
                if (l < 0.55) v *= 0.35;
              }
            }
          }
        w.side = (w.side || 0) * Math.exp(-dt * 0.8);
        const ex = n.x - w.x,
          ey = n.y - w.y,
          l = Math.hypot(ex, ey),
          last = w.path.length === 1;
        w.v += (v - w.v) * Math.min(1, dt * 4);
        if (l < (last ? 0.1 : 0.35)) {
          w.path.shift();
          if (!w.path.length) this.arrive(w);
        } else {
          let nx = ex / l,
            ny = ey / l;
          if (!last && l > 0.5) {
            const sx = -ny * w.side * -1,
              sy = nx * w.side * -1;
            nx += sx;
            ny += sy;
            const m = Math.hypot(nx, ny);
            nx /= m;
            ny /= m;
          }
          const s = Math.min(w.v * dt, l);
          w.x += nx * s;
          w.y += ny * s;
          const f = s / l;
          w.zone = n.zone;
          if (n.zone === 'ground') {
            w.z += (0 - w.z) * Math.min(1, dt * 8);
            w.u = n.u;
          } else {
            w.u = uAt(w.x, w.y, n.u);
            const r = Math.hypot(w.x, w.y);
            w.z = Math.abs(w.u - n.u) < 0.3 ? h(clamp(r > RO - 0.2 ? n.u : w.u, 0, WALK_TOP + 0.05)) : w.z;
          }
          want = heading(nx, ny);
        }
        clip = w.slow ? 'stroll' : 'walk';
        rate = w.v / p.speed(clip);
      } else {
        w.t -= dt;
        // nobody stands between you and the table you came to look at
        if (w.spot?.kind === 'browse' && w.spot.shop === this.at) w.t = Math.min(w.t, 0.3);
        want = w.mate ? heading(w.mate.x - w.x, w.mate.y - w.y) : w.face;
        clip = w.clip;
        if (w.spot) {
          w.x += (w.spot.x - w.x) * Math.min(1, dt * 5);
          w.y += (w.spot.y - w.y) * Math.min(1, dt * 5);
          w.z = w.spot.z;
        }
        if (w.t < 0) {
          if (w.mate) {
            w.mate.mate = null;
            w.mate.t = Math.min(w.mate.t, 1 + Math.random() * 3);
            w.mate.clip = 'look';
            w.mate = null;
          }
          this.next(w);
        }
      }
      const turn = angTo(w.head, want);
      w.head += turn * (1 - Math.exp(-dt * (w.state === 'walk' ? 6 : 3.5)));
      if (d < 3.2 && !w.hello) look = clamp(angTo(w.head, heading(dx, dy)), -1.1, 1.1);
      if (Math.abs(look) > 1.05) look = 0;
      p.wantLook = look;
      if (d < nd && w.state !== 'walk') {
        nd = d;
        this.near = w;
      }
      p.play(clip);
      p.place(w.x, w.y, w.z, w.head);
      const c = p.mesh.position,
        far = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z);
      p.detail(far > 9);
      L.set(c.x, c.y + 0.9, c.z);
      p.mesh.visible = frustum.intersectsSphere({ center: L, radius: 1.3 }) && far > 0.55;
      if (p.mesh.visible) {
        w.skip = (w.skip || 0) + dt;
        if (far < 14 || w.skip > 0.06) {
          p.pose(w.skip, rate);
          w.skip = 0;
        }
        this.light(w);
      }
      M.makeScale(clip === 'sit' ? 0.01 : 0.95, 1, 0.95);
      M.setPosition(w.x, w.z + 0.022, -w.y);
      this.shadow.setMatrixAt(k++, M);
    }
    this.shadow.count = k;
    this.shadow.instanceMatrix.needsUpdate = true;
  }
  light(w) {
    const u = w.p.u,
      k = u.key.value,
      r = Math.hypot(w.x, w.y) || 1;
    floorLight(w, k);
    const l = k.x * 0.3 + k.y * 0.6 + k.z * 0.1,
      cap = 5.5;
    if (l > cap) k.multiplyScalar(cap / l);
    u.fill.value
      .copy(k)
      .multiplyScalar(0.34)
      .addScalar(0.11 - 0.06 * U.night.value);
    k.multiplyScalar(0.95).addScalar(0.05);
    const inShop = r > RO + 0.05,
      q = inShop ? -0.15 : w.zone === 'ground' ? -0.25 : -0.85;
    u.keyDir.value.set((w.x / r) * q, 1, (-w.y / r) * q).normalize();
  }
}
