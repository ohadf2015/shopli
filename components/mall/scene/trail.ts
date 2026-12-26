// What makes the round worth walking: a pair of lanterns at every shop that light when you
// have been there, sparks over the products that are trending, and the leaf you fly on.
import * as THREE from 'three';
import { U, FINISH } from './world';
import { RO, V } from './core';

export function buildTrail(scene, shops, rising) {
  // lanterns: a closed seed pod on a cord, dark until its shop has been visited
  const pod = new THREE.SphereGeometry(1, 14, 12),
    p = pod.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      y = p.getY(i),
      rib = 1 + 0.09 * Math.cos(a * 7),
      taper = 0.62 + 0.3 * Math.sqrt(Math.max(0, 1 - y * y)) - 0.16 * y;
    p.setXYZ(i, p.getX(i) * rib * taper, y * 1.25, p.getZ(i) * rib * taper);
  }
  pod.computeVertexNormals();
  const spots = shops.flatMap((s, i) =>
      [-1, 1].map((side) => {
        const c = Math.cos(s.a),
          q = Math.sin(s.a),
          across = side * 1.92;
        return {
          shop: i,
          at: V(c * (RO - 0.62) + q * across, q * (RO - 0.62) - c * across, s.z + (i === 6 ? 2.12 : 2.3)),
        };
      }),
    ),
    on = new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1);
  on.setUsage(THREE.DynamicDrawUsage);
  pod.setAttribute('on', on);
  const lanterns = new THREE.InstancedMesh(
      pod,
      new THREE.ShaderMaterial({
        uniforms: { ...U },
        vertexShader:
          'attribute float on; uniform float time; varying vec3 vP, vN; varying float vOn, vY; void main(){ vOn=on; vY=position.y; vec4 m=instanceMatrix*vec4(position,1.); m.x+=sin(time*.8+m.y)*.012; vP=m.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader: `uniform sampler2D noise; uniform float time; varying vec3 vP, vN; varying float vOn, vY; ${FINISH} void main(){ vec3 n=normalize(vN), v=normalize(eye-vP); float a=atan(n.z,n.x); float rib=.5+.5*cos(a*7.); float paper=.75+.5*texture2D(noise,vec2(a*.35,vY*.3)).r; float f=max(dot(n,v),0.); vec3 off=vec3(.10,.085,.05)*(.35+.65*f)*paper*mix(1.,.4,night); vec3 lit=mix(vec3(1.5,.52,.10),vec3(2.4,1.55,.62),f*f)*(.55+.45*rib)*paper*(.94+.06*sin(time*2.3+vP.x*3.)); gl_FragColor=vec4(film(mist(mix(off,lit,vOn),vP)),1.); }`,
      }),
      spots.length,
    ),
    M = new THREE.Matrix4();
  spots.forEach((s, i) => {
    M.makeScale(0.115, 0.15, 0.115).setPosition(s.at);
    lanterns.setMatrixAt(i, M);
  });
  lanterns.frustumCulled = false;
  scene.add(lanterns);
  const cord = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.006, 0.006, 1, 4),
    new THREE.MeshBasicMaterial({ color: '#0d0c0a' }),
    spots.length,
  );
  spots.forEach((s, i) => {
    M.makeScale(1, 0.55, 1).setPosition(s.at.x, s.at.y + 0.44, s.at.z);
    cord.setMatrixAt(i, M);
  });
  cord.frustumCulled = false;
  scene.add(cord);

  // the light a lit lantern throws around itself
  const halo = new THREE.BufferGeometry(),
    haloOn = new THREE.BufferAttribute(new Float32Array(spots.length), 1);
  halo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      spots.flatMap((s) => s.at.toArray()),
      3,
    ),
  );
  halo.setAttribute('on', haloOn);
  const glow = new THREE.Points(
    halo,
    new THREE.ShaderMaterial({
      uniforms: { ...U, res: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute float on; uniform float res; varying float vA; void main(){ vec4 m=viewMatrix*vec4(position,1.); m.z+=.16; vA=on*smoothstep(60.,20.,-m.z); gl_Position=projectionMatrix*m; gl_PointSize=clamp(res*.95/max(-m.z,.4),6.,320.); }',
      fragmentShader:
        'varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.58,.22)*pow(max(0.,1.-r),2.6)*vA*.42,1.); }',
    }),
  );
  glow.frustumCulled = false;
  glow.renderOrder = 6;
  scene.add(glow);

  // sparks rising from what is trending
  const N = 12,
    from = [],
    key = [];
  for (const it of rising)
    for (let i = 0; i < N; i++) {
      from.push(it.pos.x, it.pos.y, it.pos.z);
      key.push((i + 0.5) / N, it.w, it.face);
    }
  const sg = new THREE.BufferGeometry(),
    at = new THREE.Float32BufferAttribute(from, 3).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', at);
  sg.setAttribute('key', new THREE.Float32BufferAttribute(key, 3));
  const sparks = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      uniforms: { ...U, res: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute vec3 key; uniform float res, time; varying float vA; void main(){ float k=key.x, l=fract(time*.21+k*7.31); vec3 p=position; float s=(fract(k*17.7)-.5)*key.y*1.35; p.x+=cos(key.z)*s+sin(time*1.3+k*30.)*.02; p.z+=-sin(key.z)*s; p.y+=-.12+l*.85; vec4 m=viewMatrix*vec4(p,1.); vA=sin(l*3.1416)*smoothstep(22.,6.,-m.z); gl_Position=projectionMatrix*m; gl_PointSize=clamp(res*.030*(.6+fract(k*5.3))/max(-m.z,.3),2.,26.); }',
      fragmentShader:
        'varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.42,.24)*(smoothstep(.45,.1,r)+pow(max(0.,1.-r),2.)*.6)*vA,1.); }',
    }),
  );
  sparks.frustumCulled = false;
  sparks.renderOrder = 7;
  scene.add(sparks);

  // a lily pad to fly on, with a curled rim you can see at the bottom of the view
  const R = 26,
    S = 56,
    lp = [],
    lu = [],
    li = [];
  for (let i = 0; i <= R; i++)
    for (let j = 0; j <= S; j++) {
      const r = i / R,
        a = 0.16 + (j / S) * (Math.PI * 2 - 0.32),
        rim = Math.max(0, r - 0.86) / 0.14;
      lp.push(
        Math.cos(a) * (r * 0.78 - rim * 0.03) * (1 + 0.035 * Math.sin(a * 5)),
        -0.09 * (1 - r) * (1 - r) + rim * rim * 0.1 + 0.016 * Math.sin(a * 11) * r * r,
        Math.sin(a) * (r * 0.78 - rim * 0.03) * (1 + 0.035 * Math.sin(a * 5)),
      );
      lu.push(r, a);
    }
  for (let i = 0; i < R; i++)
    for (let j = 0; j < S; j++) {
      const a = i * (S + 1) + j;
      li.push(a, a + S + 1, a + 1, a + 1, a + S + 1, a + S + 2);
    }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lg.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
  lg.setIndex(li);
  lg.computeVertexNormals();
  const leaf = new THREE.Mesh(
    lg,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vP, vN; varying vec2 vU; void main(){ vU=uv; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*m; }',
      fragmentShader: `uniform sampler2D noise; varying vec3 vP, vN; varying vec2 vU; ${FINISH} void main(){ float r=vU.x,a=vU.y; float k=abs(fract(a*2.86)-.5)*2.; float vein=smoothstep(.055/(.12+r),.0,k)+.6*smoothstep(.10,.0,abs(fract(a*5.73+r*.6)-.5)*r*2.)*step(.45,r); vec2 lq=vec2(cos(a),sin(a))*r; float fine=smoothstep(.10,.0,abs(fract(r*9.+k*1.7)-.5)*.5)*.35; vec3 al=mix(vec3(.018,.050,.020),vec3(.045,.095,.028),texture2D(noise,lq*.5).r)*(.7+.6*texture2D(noise,lq*2.3).g); al=mix(al,vec3(.10,.165,.06),clamp(vein*.8+fine*.35,0.,1.)*.75); al=mix(al,vec3(.075,.040,.022),smoothstep(.93,1.,r)*.8); al=mix(al,vec3(.11,.085,.03),smoothstep(.66,.8,texture2D(noise,lq*1.3+.4).b)*.5); vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n; vec3 v=normalize(eye-vP); float up=max(n.y,0.); vec3 l=mix(vec3(1.15,1.2,1.1),vec3(.10,.20,.26),night); vec3 c=al*l*(.35+.85*up)+l*pow(max(dot(reflect(-v,n),vec3(0.,1.,0.)),0.),18.)*.10; c+=vec3(.02,.5,.42)*clamp(vein,0.,1.)*night*.25; gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
    }),
  );
  leaf.visible = false;
  leaf.renderOrder = 2;
  scene.add(leaf);

  const lit = new Set(),
    level = spots.map(() => 0),
    rung = { i: -1, k: 0 };
  return {
    leaf,
    glow,
    sparks,
    light: (shop) => lit.add(shop),
    lanterns: spots.map((s) => s.at),
    /** A touched lantern flares up. */
    ring(i) {
      rung.i = i;
      rung.k = 1;
    },
    /** Sparks stay with their product as it moves. */
    follow() {
      rising.forEach((it, k) => {
        for (let i = 0; i < N; i++) at.setXYZ(k * N + i, it.pos.x, it.pos.y, it.pos.z);
      });
      at.needsUpdate = true;
    },
    step(dt) {
      let moved = false;
      for (const s of lit as Set<number>) U.wake.value[s] = Math.min(1, U.wake.value[s] + dt / 2.1);
      spots.forEach((s, i) => {
        const want = lit.has(s.shop) ? 1 : 0.4;
        if (Math.abs(level[i] - want) < 0.001) return;
        level[i] += (want - level[i]) * (1 - Math.exp(-dt * 2.2));
        if (Math.abs(level[i] - want) < 0.004) level[i] = want;
        moved = true;
      });
      if (rung.k > 0) moved = true;
      rung.k = Math.max(0, rung.k - dt / 1.6);
      if (moved)
        level.forEach((l, i) => {
          const v = l + (i === rung.i ? rung.k * 1.4 : 0);
          on.setX(i, v);
          haloOn.setX(i, v);
        });
      if (moved) on.needsUpdate = haloOn.needsUpdate = true;
    },
  };
}
