// How each shop shows its products: they travel round the table, each shop in its own way, and
// the one in front stands large before you. A swipe moves them on.
import * as THREE from 'three';
import { U, FINISH } from './world';
import { RO, V, TAU, clamp } from './core';
import { ROOMS } from './stock';
import { lookOf } from './rooms';
import { bloomOf } from './fronts';

/** The table's top above the floor, and its middle behind the opening. */
const TOP = 0.9,
  MID = 1.78;

/**
 * Where a product stands when it is `d` places from the front of `n`:
 * t along the table, q into the shop, z above the table, s its size, `on` what carries it.
 */
type Spot = { t: number; q: number; z: number; s: number };
type Way = { on: 'post' | 'cord' | 'air'; at: (d: number, n: number, time: number) => Spot };
const near = (d) => Math.max(0, 1 - Math.abs(d));
const ring = (d, n) => (d / n) * TAU;
const WAYS: Record<string, Way> = {
  // planets on a tilted ring
  orbit: {
    on: 'air',
    at: (d, n, time) => {
      const a = ring(d, n);
      return {
        t: 0.96 * Math.sin(a),
        q: MID - 0.5 * Math.cos(a),
        z: 0.12 + 0.3 * (1 - Math.cos(a)) + 0.03 * Math.sin(time * 1.3 + d * 2),
        s: 0.86 + 0.66 * near(d),
      };
    },
  },
  // hung on cords, each swinging a little
  swing: {
    on: 'cord',
    at: (d, n, time) => {
      const a = ring(d, n);
      return {
        t: 0.98 * Math.sin(a) + 0.035 * Math.sin(time * 1.1 + d * 3),
        q: MID - 0.55 * Math.cos(a),
        z: 0.1 + 0.36 * (1 - Math.cos(a)) + 0.13 * Math.sin(d * 2.2) ** 2 * (1 - near(d)),
        s: 0.84 + 0.68 * near(d),
      };
    },
  },
  // over the top and down to you, like the drum of a mill
  drum: {
    on: 'air',
    at: (d, n) => {
      const a = ring(d, n);
      return {
        t: 0.92 * Math.sin(a),
        q: MID - 0.46 * Math.cos(a),
        z: 0.08 + 0.52 * (1 - Math.cos(a)) * (0.6 + 0.4 * Math.abs(Math.sin(a))),
        s: 0.8 + 0.74 * near(d),
      };
    },
  },
  // round the table in hops
  hop: {
    on: 'post',
    at: (d, n) => {
      const a = ring(d, n),
        f = Math.abs(d - Math.round(d));
      return {
        t: 0.96 * Math.sin(a),
        q: MID - 0.52 * Math.cos(a),
        z: 0.05 + 0.16 * (1 - Math.cos(a)) + 0.34 * Math.sin(Math.min(1, f * 2) * Math.PI * 0.5) ** 2,
        s: 0.88 + 0.62 * near(d),
      };
    },
  },
  // a row that opens for the one in the middle
  fan: {
    on: 'post',
    at: (d, n) => {
      const e = Math.sign(d) * Math.min(1, Math.abs(d)),
        edge = clamp((n / 2 - Math.abs(d)) * 2.5, 0, 1);
      return {
        t: d * 0.36 + e * 0.3,
        q: MID - 0.5 + Math.abs(e) * 0.42 + Math.abs(d) * 0.05,
        z: 0.05 + 0.1 * Math.abs(d),
        s: (0.94 + 0.62 * near(d)) * edge,
      };
    },
  },
  // carried past on a stream
  stream: {
    on: 'post',
    at: (d, n, time) => {
      const a = ring(d, n);
      return {
        t: 1.02 * Math.sin(a),
        q: MID - 0.58 * Math.cos(a) + 0.1 * Math.sin(a * 2),
        z: 0.07 + 0.24 * (1 - Math.cos(a)) * (1 + 0.3 * Math.sin(a * 2)) + 0.012 * Math.sin(time * 2 + d * 4),
        s: 0.88 + 0.66 * near(d),
      };
    },
  },
  // steps of a winners' stand, one higher than the last
  stand: {
    on: 'post',
    at: (d, n) => {
      const a = ring(d, n);
      return {
        t: 0.96 * Math.sin(a),
        q: MID - 0.5 * Math.cos(a),
        z: 0.1 + 0.26 * near(d) * 0.4 + 0.2 * (1 - Math.cos(a)),
        s: 0.84 + 0.7 * near(d),
      };
    },
  },
};
const BY_HANG = {
  rings: 'orbit',
  bulbs: 'swing',
  fire: 'drum',
  balls: 'hop',
  mirror: 'fan',
  pans: 'stream',
  well: 'stand',
  bars: 'stream',
  birds: 'swing',
};

export function buildWheels(scene, shops) {
  const total = shops.reduce((n, s) => n + s.items.length, 0) + 1;
  // what carries them: a post with a lit rim, or a cord to the ceiling
  const post = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.17, 0.19, 1, 36, 1).translate(0, -0.5, 0),
      new THREE.ShaderMaterial({
        uniforms: { ...U },
        vertexShader:
          'attribute vec4 tone; varying vec3 vP, vN, vT; varying float vR, vK, vY; void main(){ vec4 p=instanceMatrix*vec4(position,1.); vP=p.xyz; vN=normal; vT=tone.rgb; vK=tone.a; vR=length(position.xz)/.17; vY=(p.y-(instanceMatrix*vec4(0.,0.,0.,1.)).y); gl_Position=projectionMatrix*viewMatrix*p; }',
        fragmentShader: `varying vec3 vP, vN, vT; varying float vR, vK, vY; ${FINISH} void main(){ vec3 n=normalize(vN), v=normalize(eye-vP); float top=step(.5,n.y); float rim=top*smoothstep(.80,.92,vR)+(1.-top)*smoothstep(-.035,-.005,vY); vec3 c=(vec3(.020,.016,.013)+vT*vT*.035)*(.5+.6*max(dot(n,v),0.)+.5*top)+vT*(rim*1.1+top*.05+(1.-top)*.16*exp(vY*6.))*vK; gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
      }),
      total,
    ),
    tone = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4),
    cord = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 1, 4).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ color: '#17130f' }),
      total,
    ),
    M = new THREE.Matrix4();
  post.geometry.setAttribute('tone', tone);
  tone.setUsage(THREE.DynamicDrawUsage);
  for (const m of [post, cord]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }

  const wheels = shops.map((s, i) => {
    const look = lookOf(ROOMS[i]),
      box = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.5, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
    box.position.copy(V(Math.cos(s.a) * (RO + 1.35), Math.sin(s.a) * (RO + 1.35), s.z + TOP + 0.55));
    box.rotation.y = Math.atan2(-Math.cos(s.a), Math.sin(s.a));
    box.updateMatrixWorld();
    scene.add(box);
    return {
      i,
      s,
      box,
      items: s.items,
      way: WAYS[BY_HANG[look.hang]] ?? WAYS.orbit,
      light: bloomOf(ROOMS[i]),
      cos: Math.cos(s.a),
      sin: Math.sin(s.a),
      /** Which product is in front, as a number that also passes between two of them. */
      now: 0,
      to: 0,
      v: 0,
      rest: 2 + i * 0.6,
      own: false,
    };
  });
  let time = 0,
    here = -1;
  const wrap = (x, n) => ((((x + n / 2) % n) + n) % n) - n / 2;
  const frontOf = (w) => ((Math.round(w.to) % w.items.length) + w.items.length) % w.items.length;

  return {
    boxes: wheels.map((w) => w.box),
    front: (i) => wheels[i].items[frontOf(wheels[i])],
    /** Where the front one stands, for you to look at. */
    middle: (i, out) => {
      const w = wheels[i],
        q = RO + MID - 0.5;
      return out.copy(V(w.cos * q, w.sin * q, w.s.z + TOP + 0.42));
    },
    /** One full turn, to greet you. */
    greet(i) {
      wheels[i].to = Math.round(wheels[i].to) + wheels[i].items.length;
      wheels[i].rest = 5;
    },
    turn(i, by) {
      const w = wheels[i];
      w.to = Math.round(w.to) + by;
      w.own = true;
    },
    /** Follows a finger. `by` is in products. */
    drag(i, by) {
      const w = wheels[i];
      w.to -= by;
      w.v = w.v * 0.6 - by * 0.4;
      w.own = true;
    },
    /** The finger is up: roll on a little, then stop with a product in front. */
    drop(i) {
      const w = wheels[i];
      w.to = Math.round(w.to + clamp(w.v * 5, -2.4, 2.4));
      w.v = 0;
    },
    show(it) {
      const w = wheels[it.shop];
      if (!w) return;
      w.to += wrap(w.items.indexOf(it) - w.to, w.items.length);
      w.own = true;
    },
    /** The table you stand at turns more slowly, so there is time to look. */
    stand(i) {
      here = i;
      if (wheels[i]) wheels[i].rest = 5.5;
    },
    leave(i) {
      if (wheels[i]) wheels[i].own = false;
    },
    step(dt, eye, calm) {
      time += dt;
      let k = 0,
        c = 0;
      for (const w of wheels) {
        const n = w.items.length,
          far = Math.hypot(eye.x - w.box.position.x, eye.z - w.box.position.z, (eye.y - w.box.position.y) * 1.5);
        w.off = far > 26;
        if (w.off || !n) continue;
        if (!w.own && !calm && (w.rest -= dt) < 0) {
          w.rest = w.i === here ? 5.5 : 3.4;
          w.to = Math.round(w.to) + 1;
        }
        w.now += (w.to - w.now) * (1 - Math.exp(-dt * (Math.abs(w.to - w.now) > 2 ? 2.6 : 6)));
        const lit = U.wake.value[w.i];
        w.items.forEach((it, j) => {
          const d = wrap(j - w.now, n),
            p = w.way.at(d, n, calm ? 0 : time),
            q = RO + p.q,
            f = near(d);
          it.g.position.copy(V(w.cos * q + w.sin * p.t, w.sin * q - w.cos * p.t, w.s.z + TOP + p.z));
          it.g.scale.setScalar(Math.max(0.001, p.s));
          it.size = p.s;
          it.first = f;
          it.pos.copy(it.g.position).setY(it.g.position.y + (it.h * p.s) / 2);
          const g = it.g.position,
            s = Math.max(0.001, Math.min(1, p.s));
          if (w.way.on === 'cord') {
            const y = g.y + it.h * p.s;
            M.makeScale(1, Math.max(0.01, w.s.z + 3.1 - y), 1).setPosition(g.x, y, g.z);
            cord.setMatrixAt(c++, M);
          } else {
            const up = w.way.on === 'post' ? Math.max(0.02, p.z) : 0.022;
            M.makeScale(s * (0.8 + 0.5 * f), up, s * (0.8 + 0.5 * f)).setPosition(g.x, g.y - 0.002, g.z);
            tone.setXYZW(k, ...(w.light as [number, number, number]), (0.35 + 0.75 * f) * (0.35 + 0.65 * lit));
            post.setMatrixAt(k++, M);
          }
        });
      }
      post.count = k;
      cord.count = c;
      post.instanceMatrix.needsUpdate = cord.instanceMatrix.needsUpdate = tone.needsUpdate = true;
    },
  };
}
