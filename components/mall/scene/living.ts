// What changes on its own: rain, a rainbow, birds over the skylight, butterflies that know where a bud is, and lamps that plants give off at night.
import * as THREE from 'three';
import { U, FINISH, load } from './world';
import { TAU, FALL, V } from './core';
export async function buildLiving(scene, small) {
  // glowing plants: the same points the night light was worked out from
  const pts = await load.json('glow.json'),
    COL = [
      [0.21, 0.94, 0.78],
      [0.28, 0.78, 1],
      [0.69, 0.42, 1],
      [0.42, 1, 0.6],
      [1, 0.44, 0.78],
    ],
    g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      pts.flatMap(([x, y, z]) => V(x, y, z).toArray()),
      3,
    ),
  );
  g.setAttribute(
    'col',
    new THREE.Float32BufferAttribute(
      pts.flatMap((p) => COL[p[3]]),
      3,
    ),
  );
  const glow = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...U, res: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute vec3 col; uniform float res, time, night; varying vec3 vC; void main(){ vec4 m=viewMatrix*vec4(position,1.); vC=col*night*(.75+.25*sin(time*.9+position.y*3.+position.x))*smoothstep(48.,8.,-m.z)*smoothstep(.4,1.4,-m.z); gl_Position=projectionMatrix*m; gl_PointSize=clamp(res*.62/max(-m.z,.5),4.,170.); }',
      fragmentShader:
        'varying vec3 vC; void main(){ vec2 p=(gl_PointCoord-.5)*2.; float r=length(p); float b=length(vec2(p.x*1.25,(p.y+.02)*.8)); float core=smoothstep(.115,.07,b); float halo=pow(max(0.,1.-r),3.2); gl_FragColor=vec4(vC*halo*.55+(vC*.6+.4*vC.g)*core*.95,1.); }',
    }),
  );
  glow.frustumCulled = false;
  glow.renderOrder = 6;
  scene.add(glow);
  // rain through the open skylight
  const n = small ? 420 : 800,
    rp = new Float32Array(n * 6),
    rk = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU,
      r = Math.sqrt(Math.random()) * 9.2,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      s = Math.random();
    rp.set([x, 0, z, x, 1, z], i * 6);
    rk.set([s, 0.8 + Math.random() * 0.5, s, 0.8 + Math.random() * 0.5], i * 4);
    rk[i * 4 + 3] = rk[i * 4 + 1];
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rg.setAttribute('k', new THREE.BufferAttribute(rk, 2));
  const rain = new THREE.LineSegments(
    rg,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute vec2 k; uniform float time, wet; varying float vA; void main(){ float y=34.*(1.-fract(time*.42*k.y+k.x)); vec3 p=vec3(position.x+.02*y,y+position.y*.62*k.y,position.z); vec4 m=viewMatrix*vec4(p,1.); vA=step(k.x*7.-floor(k.x*7.),wet)*smoothstep(.3,2.,-m.z)*mix(.55,1.,position.y); gl_Position=projectionMatrix*m; }',
      fragmentShader:
        'uniform float night; varying float vA; void main(){ gl_FragColor=vec4(mix(vec3(.62,.70,.72),vec3(.20,.34,.46),night)*vA*.42,1.); }',
    }),
  );
  rain.frustumCulled = false;
  rain.renderOrder = 9;
  rain.visible = false;
  scene.add(rain);
  // a rainbow in the spray, only when daylight and rain meet
  const bow = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15),
    new THREE.ShaderMaterial({
      uniforms: { ...U, on: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying vec2 vU; void main(){ vU=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform sampler2D noise; uniform float on, time; varying vec2 vU; void main(){ float r=length(vU), q=(r-.70)/.17; if(q<0.||q>1.||vU.y<-.1) discard; vec3 c=clamp(vec3(1.5-abs(q*4.-3.6),1.5-abs(q*4.-2.2),1.5-abs(q*4.-.7)),0.,1.); float e=smoothstep(0.,.25,q)*smoothstep(1.,.75,q)*smoothstep(-.1,.35,vU.y)*(.5+.8*texture2D(noise,vU*.3+time*.01).r); gl_FragColor=vec4(mix(c,vec3(.5),.25)*e*on*.085,1.); }',
    }),
  );
  bow.position.copy(V(6.6 * Math.cos(FALL), 6.6 * Math.sin(FALL), 3.2));
  bow.lookAt(-0.6, 3.2, 11.9);
  bow.renderOrder = 8;
  bow.visible = false;
  scene.add(bow);
  // birds, high up
  const wing = (n0, size, mat) => {
    const gg = new THREE.InstancedBufferGeometry();
    gg.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, -0.5, 0, 0, 0.5, 1, 0, 0.28, 1.05, 0, -0.62, 0, 0, -0.5, 0, 0, 0.5, -1, 0, 0.28, -1.05, 0, -0.62],
        3,
      ),
    );
    gg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const at = new THREE.InstancedBufferAttribute(new Float32Array(n0 * 4), 4),
      yw = new THREE.InstancedBufferAttribute(new Float32Array(n0 * 2), 2);
    at.setUsage(THREE.DynamicDrawUsage);
    yw.setUsage(THREE.DynamicDrawUsage);
    gg.setAttribute('at', at);
    gg.setAttribute('yw', yw);
    gg.instanceCount = n0;
    const m = new THREE.Mesh(
      gg,
      new THREE.ShaderMaterial({
        uniforms: { ...U, size: { value: size } },
        side: THREE.DoubleSide,
        transparent: true,
        vertexShader:
          'attribute vec4 at; attribute vec2 yw; uniform vec3 eye; uniform float time, size; varying vec2 vU; varying vec3 vP; void main(){ vec3 p=position; vU=p.xz; float f=sin(time*yw.y+at.w*40.)*' +
          (mat === 'fly' ? '1.15+.25' : '.5+.12') +
          '; float x=abs(p.x), sg=sign(p.x); p=vec3(sg*x*cos(f), x*sin(f), p.z); float c=cos(yw.x), s=sin(yw.x); p=vec3(p.x*c+p.z*s, p.y, -p.x*s+p.z*c)*size*(.8+at.w*.4)*smoothstep(.5,1.5,distance(at.xyz,eye)); vP=at.xyz+p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
        fragmentShader:
          mat === 'fly'
            ? `varying vec2 vU; varying vec3 vP; ${FINISH} void main(){ float x=abs(vU.x), z=vU.y; float up=length((vec2(x,z)-vec2(.52,-.28))/vec2(.54,.36)), lo=length((vec2(x,z)-vec2(.42,.24))/vec2(.42,.27)); float body=smoothstep(.07,.04,x)*step(abs(z),.38); if(min(up,lo)>1. && body<.5) discard; float e=min(up,lo); vec3 c=mix(vec3(.02,.36,.95),vec3(.12,.72,1.),smoothstep(.9,.1,e)); c=mix(c,vec3(.008,.012,.02),max(smoothstep(.74,.9,e),body)); gl_FragColor=vec4(film(c*mix(.62,.95,night)),1.); }`
            : 'uniform float night; varying vec2 vU; varying vec3 vP; void main(){ float x=abs(vU.x); if(vU.y>.30-x*.10||vU.y<-.10-x*.42||vU.y<-.55) discard; gl_FragColor=vec4(mix(vec3(.13,.15,.16),vec3(.01,.015,.025),night),1.); }',
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    m.visible = false;
    scene.add(m);
    return { m, at, yw, n: n0 };
  };
  const birds = wing(9, 0.75, 'bird'),
    flies = wing(small ? 9 : 14, 0.15, 'fly');
  let flock = null,
    swarm = null;
  const tmp = new THREE.Vector3(),
    tgt = new THREE.Vector3();
  const want = { night: 0, wet: 0, haze: 0, gold: 0 };
  return {
    want,
    glow,
    rain,
    bow,
    flies,
    birds() {
      flock = { t: 0, a: Math.random() * TAU };
      birds.m.visible = true;
    },
    /** Butterflies start near you and drift to a place; path() keeps them to the walkway. */
    lead(from, path, end) {
      swarm = { t: 0, path, end, i: 0, at: from.clone() };
      flies.m.visible = true;
      for (let i = 0; i < flies.n; i++)
        flies.at.setXYZW(
          i,
          from.x + (Math.random() - 0.5) * 1.6,
          from.y + (Math.random() - 0.5),
          from.z + (Math.random() - 0.5) * 1.6,
          Math.random(),
        );
    },
    get leading() {
      return !!swarm;
    },
    stop() {
      swarm = null;
      flies.m.visible = false;
    },
    /** A burst from an opening flower. */
    burst(p) {
      swarm = { t: 0, up: p.clone() };
      flies.m.visible = true;
      for (let i = 0; i < flies.n; i++) flies.at.setXYZW(i, p.x, p.y, p.z, Math.random());
    },
    set() {
      for (const k in want) U[k].value = want[k];
    },
    step(dt, eye) {
      for (const k in want) {
        const d = want[k] - U[k].value;
        U[k].value += Math.sign(d) * Math.min(Math.abs(d), dt * (k === 'night' ? 0.22 : 0.16));
      }
      rain.visible = U.wet.value > 0.01;
      bow.visible = U.wet.value > 0.05 && U.night.value < 0.6;
      bow.material.uniforms.on.value = Math.min(1, U.wet.value * 2) * (1 - U.night.value);
      glow.visible = U.night.value > 0.02;
      if (flock) {
        flock.t += dt;
        const q = flock.t / 13;
        for (let i = 0; i < 9; i++) {
          const r = (i + 1) >> 1,
            s = i % 2 ? 1 : -1,
            d = -16 + q * 34 - r * 1.1,
            l = s * r * 0.95,
            c = Math.cos(flock.a),
            z = Math.sin(flock.a);
          birds.at.setXYZW(i, c * d - z * l, 36.8, z * d + c * l, (i * 0.37) % 1);
          birds.yw.setXY(i, Math.atan2(-c, -z), 6.5);
        }
        birds.at.needsUpdate = birds.yw.needsUpdate = true;
        if (q > 1) {
          flock = null;
          birds.m.visible = false;
        }
      }
      if (swarm) {
        swarm.t += dt;
        const t = U.time.value;
        if (swarm.path) {
          const n = swarm.path[swarm.i];
          if (n && swarm.t > 3) {
            tgt.copy(n);
            tmp.copy(tgt).sub(swarm.at);
            const l = tmp.length(),
              wait = eye.distanceTo(swarm.at) > 5.5 ? 0.15 : 1;
            swarm.at.addScaledVector(tmp, Math.min(1, (dt * 2.6 * wait) / Math.max(l, 1e-3)));
            if (l < 0.5) swarm.i++;
          }
        }
        for (let i = 0; i < flies.n; i++) {
          const w = flies.at.getW(i),
            x = flies.at.getX(i),
            y = flies.at.getY(i),
            z = flies.at.getZ(i);
          if (swarm.up) {
            const f = w * TAU * 3 + t * 0.7;
            tgt.set(
              swarm.up.x + Math.cos(f) * (0.5 + swarm.t * 0.55),
              swarm.up.y + 0.2 + swarm.t * (0.35 + w * 0.5),
              swarm.up.z + Math.sin(f) * (0.5 + swarm.t * 0.55),
            );
          } else {
            const f = t * (0.7 + w) + i * 1.9;
            tgt.set(
              swarm.at.x + Math.cos(f) * 0.75,
              swarm.at.y + Math.sin(f * 1.7) * 0.34,
              swarm.at.z + Math.sin(f) * 0.75,
            );
          }
          const k = 1 - Math.exp(-dt * 2.2),
            nx = x + (tgt.x - x) * k,
            ny = y + (tgt.y - y) * k,
            nz = z + (tgt.z - z) * k;
          flies.at.setXYZW(i, nx, ny, nz, w);
          flies.yw.setXY(i, Math.atan2(-(nx - x), -(nz - z)), 17 + w * 9);
        }
        flies.at.needsUpdate = flies.yw.needsUpdate = true;
        if (swarm.up ? swarm.t > 9 : swarm.t > 75) {
          swarm = null;
          flies.m.visible = false;
        }
      }
    },
  };
}
