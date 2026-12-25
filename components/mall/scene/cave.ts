// Behind the waterfall: glow-worms on the ceiling and a still, shallow pool that shows them
// a second time.
import * as THREE from 'three';
import { U, FINISH, REFLECT, load } from './world';
import { FALL, PLINTH, V, clamp } from './core';

const COS = Math.cos(FALL).toFixed(5),
  SIN = Math.sin(FALL).toFixed(5);
/** The cave's own axes: along it from the waterfall inwards, and across. */
const ALONG = [11.4, 18.8],
  ACROSS = [-3.8, 3.8];
const alongOf = (x, z) => x * Math.cos(FALL) - z * Math.sin(FALL),
  acrossOf = (x, z) => -x * Math.sin(FALL) - z * Math.cos(FALL);
const WATER = -0.43;
const LAMP = V(PLINTH[0] * 0.93, PLINTH[1] * 0.93, 2.02);
/** A wave of light that runs out from where you touched. */
const FLARE =
  'uniform vec4 flare; float ring(vec3 p){ float d=distance(p,flare.xyz)-flare.w*3.4; return smoothstep(1.1,0.,abs(d))*smoothstep(3.4,1.2,flare.w); }';

/** Where the glow-worms are, as a small picture of the ceiling the water can look up in. */
function ceilingPicture(worms) {
  const n = 192,
    d = new Uint8Array(n * n * 4);
  for (const [x, , z, , size] of worms) {
    const i = ((alongOf(x, z) - ALONG[0]) / (ALONG[1] - ALONG[0])) * n,
      j = ((acrossOf(x, z) - ACROSS[0]) / (ACROSS[1] - ACROSS[0])) * n;
    for (let b = -4; b <= 4; b++)
      for (let a = -4; a <= 4; a++) {
        const X = Math.round(i) + a,
          Y = Math.round(j) + b;
        if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
        const r = Math.hypot(X - i, Y - j),
          k = (Y * n + X) * 4;
        d[k] = clamp(d[k] + 255 * size * Math.max(0, 1 - r / 1.35), 0, 255);
        d[k + 1] = clamp(d[k + 1] + 90 * size * Math.max(0, 1 - r / 4.5) ** 2, 0, 255);
      }
  }
  const t = new THREE.DataTexture(d, n, n);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  // past its edges the picture repeats, so the water is never empty
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export async function buildCave(scene) {
  const worms = await load.json('cave.json');
  U.worms.value = ceilingPicture(worms);

  // each worm is a point of light above a sticky thread with beads on it
  const at = new THREE.Float32BufferAttribute(
      worms.flatMap((w) => w.slice(0, 3)),
      3,
    ),
    points = new THREE.BufferGeometry();
  points.setAttribute('position', at);
  points.setAttribute(
    'size',
    new THREE.Float32BufferAttribute(
      worms.map((w) => w[4]),
      1,
    ),
  );
  const lights = new THREE.Points(
    points,
    new THREE.ShaderMaterial({
      uniforms: { ...U, res: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        FLARE +
        'attribute float size; uniform float res, time; varying float vA; void main(){ float fl=ring(position); vec4 m=viewMatrix*vec4(position,1.); vA=size*(.72+.28*sin(time*(.5+size)+position.x*17.+position.z*11.))*smoothstep(26.,9.,-m.z)*(1.+fl*2.2); gl_Position=projectionMatrix*m; gl_PointSize=clamp(res*.17*size*(1.+fl*1.3)/max(-m.z,.25),2.5,120.); }',
      fragmentShader:
        'varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float core=smoothstep(.22,.05,r), halo=pow(max(0.,1.-r),3.); gl_FragColor=vec4((vec3(.55,1.,.95)*core+vec3(.05,.62,.78)*halo*.55)*vA,1.); }',
    }),
  );
  lights.frustumCulled = false;
  lights.renderOrder = 6;
  scene.add(lights);

  const line = [],
    down = [];
  for (const [x, y, z, len] of worms) {
    line.push(x, y, z, x, y - len, z);
    down.push(0, 1);
  }
  const threads = new THREE.BufferGeometry();
  threads.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  threads.setAttribute('down', new THREE.Float32BufferAttribute(down, 1));
  const silk = new THREE.LineSegments(
    threads,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute float down; uniform float time; varying float vD, vY; void main(){ vD=down; vY=position.y; vec3 p=position; p.x+=down*sin(time*.6+p.z*5.)*.012; vec4 m=viewMatrix*vec4(p,1.); vY=mix(position.y,position.y,1.); gl_Position=projectionMatrix*m; }',
      fragmentShader:
        'varying float vD, vY; void main(){ float bead=smoothstep(.72,1.,sin(vY*150.)*.5+.5); gl_FragColor=vec4(vec3(.16,.62,.66)*(.13+.55*bead)*(1.-vD*.65),1.); }',
    }),
  );
  silk.frustumCulled = false;
  silk.renderOrder = 6;
  scene.add(silk);

  // the water on the cave floor
  const pool = new THREE.PlaneGeometry(ALONG[1] - ALONG[0], ACROSS[1] - ACROSS[0], 1, 1).rotateX(-Math.PI / 2),
    water = new THREE.Mesh(
      pool,
      new THREE.ShaderMaterial({
        uniforms: { ...U, lamp: { value: LAMP } },
        transparent: true,
        vertexShader:
          'varying vec3 vP; void main(){ vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader: `uniform sampler2D noise, worms; uniform float time; uniform vec3 lamp; varying vec3 vP; ${FINISH}
          void main(){
            float along=vP.x*${COS}-vP.z*${SIN}; vec2 p=vP.xz;
            vec2 n=(texture2D(noise,p*.23+vec2(time*.011,time*.007)).rg-.5)+(texture2D(noise,p*.8-vec2(time*.017,-time*.013)).gb-.5)*.45;
            vec2 o=p-eye.xz; float d=max(length(o),.05); n+=o/d*sin(d*13.-time*5.)*.28*exp(-d*1.6);
            n+=vec2(0.,1.)*sin(along*9.-time*3.)*.10*smoothstep(14.4,11.8,along);
            vec3 v=normalize(vP-eye), m=normalize(vec3(n.x*.045,1.,n.y*.045)), r=reflect(v,m); r.y=max(abs(r.y),.06);
            vec3 h=vP+r*((3.1-vP.y)/r.y); vec2 uv=vec2((h.x*${COS}-h.z*${SIN}-${ALONG[0].toFixed(1)})/${(ALONG[1] - ALONG[0]).toFixed(1)},(-h.x*${SIN}-h.z*${COS}-(${ACROSS[0].toFixed(1)}))/${(ACROSS[1] - ACROSS[0]).toFixed(1)});
            vec4 w=texture2D(worms,uv);
            float f=.10+.90*pow(1.-clamp(-dot(v,m),0.,1.),3.);
            vec3 c=vec3(.002,.012,.016)+(vec3(.45,1.,.95)*w.r*1.5+vec3(.02,.42,.52)*w.g)*(.30+f);
            vec3 l=normalize(lamp-vP); c+=vec3(1.,.55,.18)*(pow(max(dot(r,l),0.),90.)*2.2+pow(max(dot(r,l),0.),9.)*.10);
            c+=vec3(.20,.34,.36)*smoothstep(13.4,11.6,along)*f*(1.-night*.6);
            gl_FragColor=vec4(film(mist(c,vP)),.93*smoothstep(11.5,12.3,along));
          }`,
      }),
    );
  water.position.copy(
    V(((ALONG[0] + ALONG[1]) / 2) * Math.cos(FALL), ((ALONG[0] + ALONG[1]) / 2) * Math.sin(FALL), WATER),
  );
  water.rotation.y = FALL;
  water.renderOrder = 3;
  water.frustumCulled = false;
  scene.add(water);
  scene.add(teeth());
  // the lamp: a glass pod in a bronze cage, on a cord from the roof
  const pod = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 20, 16).scale(1, 1.35, 1),
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      vertexShader:
        'varying vec3 vP, vN; void main(){ vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*m; }',
      fragmentShader: `uniform float time; varying vec3 vP, vN; ${FINISH} void main(){ vec3 n=normalize(vN); float f=max(dot(n,normalize(eye-vP)),0.); float bar=smoothstep(.10,.05,abs(fract(atan(n.z,n.x)*1.273)-.5))+smoothstep(.06,.03,abs(n.y))+step(.88,abs(n.y)); vec3 c=mix(vec3(1.8,.72,.18),vec3(2.8,2.,1.05),f*f)*(.94+.06*sin(time*5.)); gl_FragColor=vec4(film(mix(c,vec3(.03,.018,.01),clamp(bar,0.,1.))),1.); }`,
    }),
  );
  pod.position.copy(LAMP);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 1.6, 5),
    new THREE.MeshBasicMaterial({ color: '#0b0a08' }),
  );
  cord.position.copy(LAMP).setY(LAMP.y + 0.9);
  scene.add(pod, cord);
  return { lights, silk, water };
}

/** Dripstone hanging from the roof and standing in the water, dark against the lights behind it. */
function teeth() {
  const geo = new THREE.ConeGeometry(1, 1, 14, 16),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = 0.5 - p.getY(i), // 0 at the tip
      a = Math.atan2(p.getZ(i), p.getX(i)),
      r = (0.1 + 0.9 * y ** 2.1) * (1 + 0.12 * Math.sin(y * 23 + a) + 0.1 * Math.sin(a * 3 + y * 7));
    p.setXYZ(i, Math.cos(a) * r * (y > 0 ? 1 : 0), y, Math.sin(a) * r * (y > 0 ? 1 : 0));
  }
  geo.computeVertexNormals();
  let seed = 5;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    list = [];
  const add = (q, t, z, len, wide, up) => {
    const x = q * Math.cos(FALL) - t * Math.sin(FALL),
      y = q * Math.sin(FALL) + t * Math.cos(FALL);
    list.push({ at: V(x, y, up ? z + len : z - len), len, wide, up });
  };
  for (let i = 0; i < 46; i++) {
    const q = 12.6 + R() * 5.4,
      t = (R() - 0.5) * 6.2;
    if (Math.abs(t) < 0.7 && q < 15.4) continue; // keep the lamp and the way in clear
    add(q, t, 3.75 - 0.05 * t * t, 0.35 + R() * R() * 1.5, 0.07 + R() * 0.13, false);
  }
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    add(12.9 + R() * 4.8, side * (1.55 + R() * 1.5), -0.7, 0.45 + R() * 1.25, 0.12 + R() * 0.2, true);
  }
  const m = new THREE.InstancedMesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { ...U, lamp: { value: LAMP } },
        side: THREE.DoubleSide,
        vertexShader:
          'varying vec3 vP, vN; void main(){ vec4 p=instanceMatrix*vec4(position,1.); vP=p.xyz; mat3 k=mat3(instanceMatrix); vN=k*(normal/vec3(dot(k[0],k[0]),dot(k[1],k[1]),dot(k[2],k[2]))); gl_Position=projectionMatrix*viewMatrix*p; }',
        fragmentShader: `uniform sampler2D noise; uniform vec3 lamp; varying vec3 vP, vN; ${FINISH} ${FLARE} void main(){ vec3 n=normalize(vN), v=normalize(eye-vP); if(dot(n,v)<0.) n=-n; vec3 b=vec3(texture2D(noise,vP.zy*1.1).r,texture2D(noise,vP.xz*1.1).g,texture2D(noise,vP.xy*1.1).b)-.5; n=normalize(n+b*1.6); vec3 al=vec3(.075,.074,.07)*(.5+texture2D(noise,vP.xy*.8+vP.z).r); vec3 l=lamp-vP; float d=dot(l,l); l=normalize(l); vec3 r=reflect(-v,n); float rim=pow(1.-max(dot(n,v),0.),2.6); vec3 c=al*(vec3(3.,1.6,.65)*max(dot(n,l),0.)/(.5+d)+vec3(.03,.34,.42)*(.18+.6*max(n.y,0.)+ring(vP)*1.1))+vec3(.03,.30,.37)*rim*(.05+.14*b.x*b.x*4.+ring(vP)*.3)+vec3(1.,.6,.25)*pow(max(dot(r,l),0.),26.)*.5/(.6+d)+vec3(.1,.8,.9)*pow(max(r.y,0.),30.)*.12; gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
      }),
      list.length,
    ),
    M = new THREE.Matrix4();
  list.forEach((s, i) => {
    M.makeRotationY(i * 1.7).scale(new THREE.Vector3(s.wide, s.up ? -s.len : s.len, s.wide));
    M.setPosition(s.at);
    m.setMatrixAt(i, M);
  });
  m.frustumCulled = false;
  return m;
}

/** Water running down in front of your eyes. Each drop shows the hall upside down, as real ones do. */
export function makeDrops() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        'varying vec2 vU; varying vec3 vR, vF, vT; void main(){ vU=position.xy; vR=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x); vT=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); vF=-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z); gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform sampler2D noise; uniform float time, drops; varying vec2 vU; varying vec3 vR, vF, vT; ${FINISH} ${REFLECT}
        void main(){ float cave=smoothstep(10.2,11.6,eye.x*${COS}-eye.z*${SIN})*step(eye.y,3.4); float asp=abs(dFdy(vU.y)/dFdx(vU.x)); vec2 p=vec2(vU.x*asp,vU.y); vec4 o=vec4(0.);
          for(int k=0;k<3;k++){ float fk=float(k), s=2.2+fk*2.6; vec2 g=p*s+fk*7.3; float col=floor(g.x), h0=fract(sin(col*91.7+fk*13.)*4375.8); g.y+=(1.-drops)*(k==0?1.6:.5)*(.4+h0)+h0*9.; vec2 id=floor(g), f=fract(g)-.5; float h=fract(sin(dot(id,vec2(127.1,311.7))+fk)*43758.5); if(h>.10+.42*drops) continue; vec2 c=(vec2(fract(h*57.),fract(h*91.))-.5)*.5; vec2 d=f-c; d.y*=.86; d.x*=1.+.25*d.y; float an=atan(d.y,d.x); float r=(.07+.20*fract(h*17.)*fract(h*31.))*smoothstep(0.,.35,drops)*(1.+.13*sin(an*2.+h*40.)+.08*sin(an*3.+h*90.)), l=length(d)/r; if(l>1.) continue; vec2 n=d/r; vec3 dir=normalize(vF-(vR*n.x+vT*n.y)*1.5); vec3 w=hall(eye,dir,1.)*1.15; float up=smoothstep(-1.,1.,n.y); w*=mix(1.05,.30,up)*step(0.,1.); w+=vec3(.8)*smoothstep(.22,.0,length(n-vec2(-.35,.5))); o=vec4(w*(1.-.75*cave),smoothstep(1.,.80,l)*(.30+.45*pow(l,3.))); }
          float film1=smoothstep(.75,1.,drops)*(.25+.5*texture2D(noise,vec2(p.x*.5,p.y*.12+time*.5)).r); if(o.a<.01) o=vec4(vec3(.62,.72,.74)*mix(1.,.25,night),film1); if(o.a<.01) discard; gl_FragColor=vec4(film(o.rgb),o.a); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 60;
  m.visible = false;
  return m;
}
