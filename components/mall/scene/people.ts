// Realistic shoppers. Every person is one picture and one body; the moves are shared.
import * as THREE from 'three';
import { U, FINISH, load, view } from './world';
const NB = 22,
  HEAD = 5,
  NECK = 4;
let head,
  buf,
  clips = {};
const bodies = [];
export async function loadPeople(n, tick = () => {}) {
  [head, buf] = await Promise.all([load.json('people.json'), load.bin('people.bin')]);
  for (const g of 'fm') {
    clips[g] = {};
    for (const k in head.clips[g]) {
      const c = head.clips[g][k],
        q = Float32Array.from(view(buf, c.q) as Int16Array, (v) => v / 32767),
        t = Float32Array.from(view(buf, c.t) as Int16Array, (v) => v / 4000);
      clips[g][k] = { ...c, q, t };
    }
  }
  await Promise.all(
    head.people.slice(0, n).map(async (p, i) => {
      const map = await load.tex(`p_${p.name}.webp`);
      map.colorSpace = THREE.NoColorSpace;
      map.anisotropy = 4;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      map.needsUpdate = true;
      const a = (k, s, norm?: boolean) => new THREE.BufferAttribute(view(buf, p[k]), s, norm),
        mk = (ix) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', a('pos', 3));
          g.setAttribute('normal', a('nor', 3, true));
          g.setAttribute('uv', a('uv', 2, true));
          g.setAttribute('sk', a('sk', 4));
          g.setAttribute('sw', a('sw', 4, true));
          g.setIndex(new THREE.BufferAttribute(view(buf, ix), 1));
          g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.9), 1.4);
          return g;
        };
      // inverse of the resting pose, ready for skinning
      const inv = p.rest.map((r, j) => {
        const q = new THREE.Quaternion(...r).invert();
        return { q, t: new THREE.Vector3(...p.head[j]).negate().applyQuaternion(q) };
      });
      bodies[i] = {
        ...p,
        map,
        geo: [mk(p.idx), p.lod ? mk(p.lod) : mk(p.idx)],
        inv,
        off: p.off.map((o) => new THREE.Vector3(...o)),
      };
      tick();
    }),
  );
  return bodies.length;
}
const VS = /* glsl */ `attribute vec4 sk, sw; uniform vec4 bones[${NB * 3}]; varying vec2 vU; varying vec3 vN, vP;
  void main(){ vec4 p = vec4(position, 1.); vec3 q = vec3(0.), n = vec3(0.); float w; int b;
    ${[0, 1, 2, 3].map((i) => `w = sw[${i}]; if (w > 0.) { b = int(sk[${i}] + .5) * 3; vec4 r0 = bones[b], r1 = bones[b+1], r2 = bones[b+2]; q += w * vec3(dot(r0,p), dot(r1,p), dot(r2,p)); n += w * vec3(dot(r0.xyz,normal), dot(r1.xyz,normal), dot(r2.xyz,normal)); }`).join('\n')}
    vec4 m = modelMatrix * vec4(q, 1.); vU = uv; vN = normalize(mat3(modelMatrix) * n); vP = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`;
const FS =
  /* glsl */ `uniform sampler2D map; uniform vec3 key, keyDir, fill; varying vec2 vU; varying vec3 vN, vP; ${FINISH}
  void main(){ float near1 = distance(vP.xz, eye.xz); if (near1 < 1.05 && fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))) > smoothstep(.6, 1., near1)) discard; vec4 t = texture2D(map, vU); if (t.a < .45) discard; vec3 al = pow(t.rgb, vec3(2.2)); al = mix(vec3(dot(al, vec3(.3,.59,.11))), al, .82) * .82; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    float d = dot(n, keyDir), k = max(d * .72 + .28, 0.), up = n.y * .5 + .5; float feet = smoothstep(-.1, .9, vP.y - (${'modelY'}));
    vec3 l = key * k * k * 2.0 + fill * (.6 + .9 * up); vec3 v = normalize(eye - vP); float rim = pow(1. - max(dot(n, v), 0.), 3.) * max(d + .35, 0.); vec3 c = al * l * mix(.62, 1., feet) + key * rim * .10; gl_FragColor = vec4(film(mist(c, vP)), 1.); }`
    .replace('modelY', 'footY')
    .replace('uniform sampler2D map;', 'uniform sampler2D map; uniform float footY;');
const Q = new THREE.Quaternion(),
  Qa = new THREE.Quaternion(),
  Y = new THREE.Quaternion(),
  Zax = new THREE.Vector3(0, 0, 1),
  pos = Array.from({ length: NB }, () => new THREE.Vector3()),
  rot = Array.from({ length: NB }, () => new THREE.Quaternion()),
  tmp = new THREE.Vector3(),
  M = new THREE.Matrix4();
export class Person {
  b: any;
  g: string;
  u: Record<string, { value: any }>;
  mesh: THREE.Mesh;
  a: { clip: string; t: number };
  old: { clip: string; t: number } | null;
  mix: number;
  look: number;
  size: number;
  wantLook: number;
  constructor(i) {
    this.b = bodies[i % bodies.length];
    this.g = this.b.g;
    this.u = {
      ...U,
      map: { value: this.b.map },
      bones: { value: Array.from({ length: NB * 3 }, () => new THREE.Vector4()) },
      key: { value: new THREE.Vector3(1, 1, 1) },
      keyDir: { value: new THREE.Vector3(0, 1, 0) },
      fill: { value: new THREE.Vector3(0.2, 0.2, 0.2) },
      footY: { value: 0 },
    };
    this.mesh = new THREE.Mesh(
      this.b.geo[0],
      new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide }),
    );
    this.mesh.rotation.order = 'YXZ';
    this.mesh.renderOrder = 1;
    this.mesh.rotation.x = -Math.PI / 2;
    this.a = { clip: 'idle', t: Math.random() * 5 };
    this.old = null;
    this.mix = 1;
    this.look = 0;
    this.size = 0.965 + ((i * 37) % 10) / 130;
    this.mesh.scale.setScalar(this.size);
    this.wantLook = 0;
  }
  play(clip) {
    if (this.a.clip === clip) return;
    this.old = this.a;
    this.a = { clip, t: clip === 'walk' || clip === 'stroll' || clip === 'wave' ? 0 : Math.random() * 6 };
    this.mix = 0;
  }
  /** Moves the clip on and works out where every bone is. */
  pose(dt, rate = 1) {
    this.a.t += dt * rate;
    if (this.old) this.old.t += dt;
    this.mix = Math.min(1, this.mix + dt * 3.2);
    if (this.mix >= 1) this.old = null;
    this.look += (this.wantLook - this.look) * Math.min(1, dt * 4);
    const C = clips[this.g],
      read = (a) => {
        const c = C[a.clip],
          L = c.n - 1,
          f = (a.t * c.fps) % L,
          i = Math.floor(f);
        return [c, i, f - i];
      },
      [c, i, f] = read(this.a),
      o = this.old && read(this.old),
      s = this.mix * this.mix * (3 - 2 * this.mix);
    const at = (c, i, f, j, out) => {
        const A = (i * NB + j) * 4,
          B = A + NB * 4,
          q = c.q;
        let x = q[A] * (1 - f) + q[B] * f,
          y = q[A + 1] * (1 - f) + q[B + 1] * f,
          z = q[A + 2] * (1 - f) + q[B + 2] * f,
          w = q[A + 3] * (1 - f) + q[B + 3] * f;
        return out.set(x, y, z, w).normalize();
      },
      T = (c, i, f, k) => c.t[i * 3 + k] * (1 - f) + c.t[i * 3 + 3 + k] * f;
    const par = head.par,
      b = this.b,
      B = this.u.bones.value;
    for (let j = 0; j < NB; j++) {
      const q = at(c, i, f, j, rot[j]);
      if (o) {
        at(o[0], o[1], o[2], j, Qa);
        if (Qa.dot(q) < 0) {
          q.x *= -1;
          q.y *= -1;
          q.z *= -1;
          q.w *= -1;
        }
        q.set(
          Qa.x + (q.x - Qa.x) * s,
          Qa.y + (q.y - Qa.y) * s,
          Qa.z + (q.z - Qa.z) * s,
          Qa.w + (q.w - Qa.w) * s,
        ).normalize();
      }
      if (j === HEAD || j === NECK) q.premultiply(Y.setFromAxisAngle(Zax, this.look * (j === HEAD ? 1 : 0.4)));
      if (par[j] < 0) {
        const m = (k) => (o ? T(o[0], o[1], o[2], k) * (1 - s) + T(c, i, f, k) * s : T(c, i, f, k));
        pos[j].set(m(0), m(1), m(2));
      } else pos[j].copy(b.off[j]).applyQuaternion(rot[par[j]]).add(pos[par[j]]);
      Q.copy(q).multiply(b.inv[j].q);
      tmp.copy(b.inv[j].t).applyQuaternion(q).add(pos[j]);
      M.makeRotationFromQuaternion(Q);
      const e = M.elements;
      B[j * 3].set(e[0], e[4], e[8], tmp.x);
      B[j * 3 + 1].set(e[1], e[5], e[9], tmp.y);
      B[j * 3 + 2].set(e[2], e[6], e[10], tmp.z);
    }
  }
  speed(clip) {
    return clips[this.g][clip].speed * this.size;
  }
  place(x, y, z, heading) {
    const m = this.mesh;
    m.position.set(x, z, -y);
    m.rotation.set(-Math.PI / 2, heading, 0);
    this.u.footY.value = z;
  }
  detail(far) {
    const g = this.b.geo[far ? 1 : 0];
    if (this.mesh.geometry !== g) this.mesh.geometry = g;
  }
}
/** Soft dark patches under feet. */
export function footShadows(n) {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 vU; void main(){ float r=dot(vU,vU); float a=smoothstep(1.,0.,r); gl_FragColor=vec4(.01,.012,.012,a*a*.72); }',
    }),
    n,
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  return m;
}
