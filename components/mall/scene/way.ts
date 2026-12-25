// The way to your next stop: a path of light on the floor, a pillar of light where it ends,
// and drifting seeds of light along the walkways that you gather by walking through them.
import * as THREE from 'three';
import { U, FINISH } from './world';
import { RI, RO, V, P, WALK_TOP, BRIDGE, FALL, h, TAU, poolR, clamp } from './core';

/** How far ahead the path shows, and how finely it is drawn, in metres. */
const REACH = 26,
  STEP = 0.32,
  N = Math.ceil(REACH / STEP);
export const SEEDS_FOR_FLOWER = 30;

/** Seeds hang in short strings along the middle of the walkway, so a string shows where to walk. */
function seedSpots() {
  const l = [],
    lane = (RI + RO) / 2 + 0.15;
  for (let u = 0.035, i = 0; u < WALK_TOP - 0.05; u += 0.0165, i++) {
    if (i % 9 > 4 || BRIDGE.some((b) => Math.abs(b - u) < 0.02)) continue;
    l.push(P(lane + 0.35 * Math.sin(u * 40), u, h(u) + 1.02));
  }
  // round the pool, and into the cave
  const c = Math.cos(FALL) * 5.4,
    s = Math.sin(FALL) * 5.4;
  for (let i = 0; i < 26; i++) {
    const f = FALL + 0.9 + (i / 26) * (TAU - 1.8),
      r = poolR(f) + 1.45;
    if (i % 7 < 4 && Math.hypot(c + Math.cos(f) * r, s + Math.sin(f) * r) < 9.3)
      l.push(V(c + Math.cos(f) * r, s + Math.sin(f) * r, 1.0));
  }
  for (const q of [10.6, 11.6, 12.6]) l.push(V(Math.cos(FALL) * q, Math.sin(FALL) * q, 0.85));
  return l;
}

export function buildWay(scene) {
  // ---- the path of light
  const pos = new Float32Array((N + 1) * 6),
    at = new Float32Array((N + 1) * 4),
    ix = [];
  for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  const g = new THREE.BufferGeometry(),
    aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage),
    aAt = new THREE.BufferAttribute(at, 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aPos);
  g.setAttribute('at', aAt);
  g.setIndex(ix);
  const show = { value: 0 },
    end = { value: 99 },
    path = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...U, show, end },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute vec2 at; varying vec2 vU; varying vec3 vP; void main(){ vU=at; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        // arrow heads run along a soft band towards the stop
        fragmentShader: `uniform float time, show, end; varying vec2 vU; varying vec3 vP; ${FINISH} void main(){ float x=abs(vU.x), d=vU.y; float edge=smoothstep(1.,.55,x); float k=fract((d+x*.42)/1.05-time*.85); float head=smoothstep(.0,.05,k)*smoothstep(.34,.26,k)*smoothstep(.80,.70,x); float band=edge*(.13+.10*smoothstep(.62,.9,x)); float rim=smoothstep(.09,.0,abs(x-.84))*.42; float far=smoothstep(${REACH.toFixed(1)},9.,d)*smoothstep(.7,1.7,d)*smoothstep(-.2,.6,end-d); vec3 c=mix(vec3(1.,.66,.24),vec3(1.,.86,.50),head)*(band+rim*.8+head*.62)*far*show; float fog=exp(-max(0.,distance(vP,eye)-6.)*.03); gl_FragColor=vec4(c*fog*expo,1.); }`,
      }),
    );
  path.frustumCulled = false;
  path.renderOrder = 3;
  path.visible = false;
  scene.add(path);

  // ---- where it ends: rings on the floor and a pillar of light
  const goal = new THREE.Group(),
    lit = { value: 0 },
    beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 2.7, 40, 1, true).translate(0, 1.35, 0),
      new THREE.ShaderMaterial({
        uniforms: { ...U, lit },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vU; varying vec3 vN, vP; void main(){ vU=uv; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader:
          'uniform sampler2D noise; uniform float time, lit, expo; uniform vec3 eye; varying vec2 vU; varying vec3 vN, vP; void main(){ float up=pow(1.-vU.y,1.7); float s=texture2D(noise,vec2(vU.x*1.5,vU.y*.35-time*.09)).r; float r=pow(abs(dot(normalize(vN),normalize(vec3(eye.x-vP.x,0.,eye.z-vP.z)))),.8); float near=smoothstep(.9,2.6,distance(eye.xz,vP.xz)); gl_FragColor=vec4(vec3(1.,.66,.26)*up*(.10+.75*s*s)*r*lit*near*expo,1.); }',
      }),
    ),
    rings = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 48).rotateX(-Math.PI / 2).translate(0, 0.05, 0),
      new THREE.ShaderMaterial({
        uniforms: { ...U, lit },
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'uniform float time, lit, expo; varying vec2 vU; void main(){ float r=length(vU); float w=fract(r*1.6-time*.5); float ring=smoothstep(.0,.12,w)*smoothstep(.42,.14,w); gl_FragColor=vec4(vec3(1.,.70,.28)*(ring*.55+.30*smoothstep(.65,.0,r))*smoothstep(1.,.7,r)*lit*expo,1.); }',
      }),
    );
  goal.add(beam, rings);
  goal.renderOrder = 6;
  beam.renderOrder = rings.renderOrder = 6;
  goal.visible = false;
  scene.add(goal);

  // ---- the seeds
  const spots = seedSpots(),
    n = spots.length,
    got = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(-1), 1),
    sg = new THREE.InstancedBufferGeometry();
  got.setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  sg.setIndex([0, 1, 2, 0, 2, 3]);
  sg.setAttribute(
    'at',
    new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((p, i) => [p.x, p.y, p.z, (i * 0.618) % 1])), 4),
  );
  sg.setAttribute('got', got);
  sg.instanceCount = n;
  const seeds = new THREE.Mesh(
    sg,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      // a gathered seed swings up to you and is gone
      vertexShader:
        'attribute vec4 at; attribute float got; uniform float time; uniform vec3 eye; varying vec2 vU; varying float vA, vS; void main(){ vU=position.xy; vS=at.w; vec3 c=at.xyz; c.y+=sin(time*1.4+at.w*40.)*.07; float k=got<0.?0.:clamp(got/.45,0.,1.); c=mix(c,eye-vec3(0.,.45,0.),k*k); vec4 m=viewMatrix*vec4(c,1.); vA=smoothstep(24.,13.,-m.z)*smoothstep(.25,.8,-m.z)*(1.-k*k); m.xy+=position.xy*.21*(1.+k*.8); gl_Position=projectionMatrix*m; }',
      fragmentShader:
        'uniform float time, expo; varying vec2 vU; varying float vA, vS; void main(){ float r=length(vU), a=atan(vU.y,vU.x)+time*.35+vS*6.; float ray=pow(.5+.5*cos(a*8.),6.)*smoothstep(.72,.10,r); float tip=smoothstep(.10,.0,abs(r-.62))*pow(.5+.5*cos(a*8.),14.); vec3 c=vec3(1.,.90,.62)*(smoothstep(.17,.06,r)*1.3+ray*.42+tip*.95)+vec3(1.,.58,.20)*pow(max(0.,1.-r),2.4)*.55; gl_FragColor=vec4(c*vA*(.85+.15*sin(time*3.+vS*30.))*expo,1.); }',
    }),
  );
  seeds.frustumCulled = false;
  seeds.renderOrder = 8;
  scene.add(seeds);

  let want = 0,
    length = 0,
    curve = null;
  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    mark = new THREE.Vector3();
  return {
    seeds: n,
    goal,
    /** Draws the path through these steps. Without steps it fades out. */
    plan(me, steps) {
      if (!steps?.length) {
        want = 0;
        return;
      }
      const l = [V(me.x, me.y, me.z)];
      let sum = 0,
        from = l[0];
      for (const s of steps) {
        const z = s.zone === 'ramp' && s.z === undefined ? h(clamp(s.u, 0, WALK_TOP)) : (s.z ?? 0),
          v = V(s.x, s.y, z),
          d = v.distanceTo(from);
        if (d < 0.12) continue;
        // only the part that shows is drawn, the rest is measured
        if (sum < REACH + 2) l.push(v);
        sum += d;
        from = v;
      }
      const z = steps[steps.length - 1];
      goal.position.copy(V(z.x, z.y, z.zone === 'ramp' && z.z === undefined ? h(clamp(z.u, 0, WALK_TOP)) : (z.z ?? 0)));
      length = sum;
      want = sum > 1.1 ? 1 : 0;
      if (l.length < 2) return;
      curve = new THREE.CatmullRomCurve3(l, false, 'centripetal');
      const L = curve.getLength();
      end.value = sum;
      let px = 0,
        pz = 1;
      for (let i = 0; i <= N; i++) {
        const d = Math.min(L, i * STEP);
        curve.getPointAt(L ? d / L : 0, p);
        curve.getPointAt(L ? Math.min(1, (d + 0.1) / L) : 0, q).sub(p);
        const m = Math.hypot(q.x, q.z);
        if (m > 1e-4) {
          px = q.x / m;
          pz = q.z / m;
        }
        const w = 0.36;
        for (const s of [0, 1]) {
          const k = i * 2 + s,
            side = s ? w : -w;
          pos[k * 3] = p.x + pz * side;
          pos[k * 3 + 1] = p.y + 0.045;
          pos[k * 3 + 2] = p.z - px * side;
          at[k * 2] = s ? 1 : -1;
          at[k * 2 + 1] = i * STEP;
        }
      }
      aPos.needsUpdate = aAt.needsUpdate = true;
    },
    /** How far it is to go. */
    left: () => length,
    shown: () => want > 0,
    /** Where a label for the stop belongs: over it when it is near, else over the path ahead of you. */
    label() {
      if (length < 15 || !curve) return mark.copy(goal.position).setY(goal.position.y + 2.05);
      return curve.getPointAt(Math.min(1, 8 / curve.getLength()), mark).setY(mark.y + 1.75);
    },
    /** Gathers what you walk through. Returns how many it was this time. */
    gather(eye) {
      let c = 0;
      spots.forEach((s, i) => {
        if (got.getX(i) >= 0 || Math.abs(s.y - eye.y) > 1.4 || Math.hypot(s.x - eye.x, s.z - eye.z) > 0.95) return;
        got.setX(i, 0);
        got.needsUpdate = true;
        c++;
      });
      return c;
    },
    step(dt) {
      show.value += (want - show.value) * (1 - Math.exp(-dt * 3));
      lit.value += ((length < 40 ? want : 0) - lit.value) * (1 - Math.exp(-dt * 3));
      path.visible = show.value > 0.01;
      goal.visible = lit.value > 0.01;
      let moving = false;
      for (let i = 0; i < n; i++) {
        const k = got.getX(i);
        if (k < 0 || k > 1) continue;
        got.setX(i, k + dt);
        moving = true;
      }
      if (moving) got.needsUpdate = true;
    },
  };
}
