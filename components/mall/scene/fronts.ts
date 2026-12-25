// What calls you in from the walkway: a garland with blossoms round every opening, light that
// falls out onto the floor, and a ring of light that shows what is inside, one product at a time.
import * as THREE from 'three';
import { U, FINISH } from './world';
import { RO, V, h, uAt, clamp } from './core';
import { ROOMS, money } from './stock';
import { lookOf } from './rooms';
import { rng } from './flora';

/** Blossom and light colour of each front. */
const BLOOM = {
  rings: [1, 0.5, 0.16],
  bulbs: [0.35, 0.62, 1],
  fire: [1, 0.3, 0.12],
  balls: [0.98, 0.72, 0.16],
  mirror: [1, 0.42, 0.56],
  pans: [0.25, 0.85, 0.72],
  well: [1, 0.76, 0.3],
  bars: [1, 0.34, 0.24],
  birds: [0.78, 0.42, 1],
};
export const bloomOf = (room) => BLOOM[lookOf(room).hang] ?? BLOOM.rings;

/** Half the width of an opening. */
const HALF = 3.12;

/** `windows` are the show windows between the shops. They get the same welcome, without a ring. */
export function buildFronts(scene, shops, windows, shop, font) {
  const doors = [
      ...shops.map((s, i) => ({ s, col: bloomOf(ROOMS[i]), light: lookOf(ROOMS[i]).light, ground: i === 6 })),
      ...windows.map((w) => ({ s: w, col: w.col, light: w.col.map((c) => 0.35 + 0.75 * c), ground: false })),
    ],
    open = new Float32Array(doors.length),
    spot = (s, t, q, z) => {
      const c = Math.cos(s.a),
        n = Math.sin(s.a);
      return V(c * (RO + q) + n * t, n * (RO + q) - c * t, z);
    },
    top = (d) => (d.ground ? 2.44 : 2.82);

  // ---- the garland
  const LEAF = 210,
    HEAD = 44,
    leafAt = [],
    headAt = [];
  doors.forEach((door, i) => {
    const { s, col } = door,
      R = rng(i * 77 + 9),
      /** A point on the garland: up one side, along the top in three swags, down the other. */
      line = (k) => {
        const H = top(door),
          W = i < shops.length ? HALF : 2.72;
        if (k < 0.24) return [-W, H * (k / 0.24), 0];
        if (k > 0.76) return [W, H * ((1 - k) / 0.24), 0];
        const x = (k - 0.24) / 0.52;
        return [-W + 2 * W * x, H - 0.3 * Math.abs(Math.sin(x * Math.PI * 3)), 0];
      };
    for (let j = 0; j < LEAF; j++) {
      const k = (j + R()) / LEAF,
        [t, z] = line(k),
        thin = k < 0.24 || k > 0.76 ? 0.7 : 1;
      const p = spot(s, t + (R() - 0.5) * 0.24, -0.52 - R() * 0.14, s.z + z + (R() - 0.5) * 0.2);
      leafAt.push([...p.toArray(), 0.15 + R() * 0.11 * thin, R() * 6.28, R(), i, s.a]);
    }
    for (let j = 0; j < HEAD; j++) {
      const k = (j + 0.5 + (R() - 0.5) * 0.7) / HEAD,
        [t, z] = line(k);
      const p = spot(s, t + (R() - 0.5) * 0.18, -0.68 - R() * 0.06, s.z + z + (R() - 0.5) * 0.18);
      headAt.push([...p.toArray(), 0.085 + R() * 0.085, R() * 6.28, R(), i, s.a, ...col]);
    }
  });
  const flat = (l, a, b) => new Float32Array(l.flatMap((x) => x.slice(a, b))),
    into = (g, l, extra) => {
      g.setAttribute('at', new THREE.InstancedBufferAttribute(flat(l, 0, 4), 4));
      g.setAttribute('how', new THREE.InstancedBufferAttribute(flat(l, 4, 8), 4));
      if (extra) g.setAttribute('col', new THREE.InstancedBufferAttribute(flat(l, 8, 11), 3));
      g.instanceCount = l.length;
    },
    near = { value: open },
    turned =
      'mat3 face(float a){ float c=cos(a), s=sin(a); return mat3(s,0.,c, 0.,1.,0., -c,0.,s); }'; /* t, up, towards you */
  const lg = new THREE.InstancedBufferGeometry();
  // one leaf: a folded blade
  lg.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0, -0.36, 0.42, 0.12, 0, 0.5, 0, 0.36, 0.42, 0.12, 0, 1.15, 0.05], 3),
  );
  lg.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
  into(lg, leafAt, false);
  const leaves = new THREE.Mesh(
    lg,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 at, how; uniform float time, wake[7]; varying vec3 vP; varying float vS, vX, vW; ${turned} void main(){ float a=how.x+sin(time*.9+how.y*20.)*.08; vec3 p=position*at.w; float c=cos(a), s=sin(a); p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z+at.w*.5*how.y); vP=face(how.w)*p+at.xyz; vS=how.y; vX=position.x; vW=how.z>6.5?1.:wake[int(how.z+.5)]; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `varying vec3 vP; varying float vS, vX, vW; ${FINISH} void main(){ vec3 al=mix(vec3(.020,.060,.014),vec3(.075,.15,.028),vS)*(vX>0.?1.2:.8); vec3 c=al*mix(vec3(1.5,1.35,1.05),vec3(.35,.5,.55),night)*(.7+.6*vW); gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
    }),
  );
  const hg = new THREE.InstancedBufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  hg.setIndex([0, 1, 2, 0, 2, 3]);
  into(hg, headAt, true);
  const heads = new THREE.Mesh(
    hg,
    new THREE.ShaderMaterial({
      uniforms: { ...U, near },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // closed and dim from afar, open and bright once you are in front
      vertexShader: `attribute vec4 at, how; attribute vec3 col; uniform float time, near[${doors.length}]; varying vec2 vU; varying vec3 vP, vC; varying float vO, vS; ${turned} void main(){ int i=int(how.z+.5); vO=clamp(.25+near[i]*1.5-how.y*.5,0.,1.); vU=position.xy; vC=col; vS=how.x; vec3 p=position*at.w*(.62+.62*vO); vP=face(how.w)*p+at.xyz; vP.y+=sin(time*1.1+how.x*3.)*.012; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `varying vec2 vU; varying vec3 vP, vC; varying float vO, vS; ${FINISH} void main(){ float r=length(vU), a=atan(vU.y,vU.x)+vS; float lobe=mix(.50,.72+.26*cos(a*5.),vO); float d=lobe-r; if(d<0.) discard; float fold=.65+.35*cos(a*5.); vec3 c=mix(vC,vec3(1.,.94,.80),smoothstep(.30,.0,r)*.9)*(.35+.85*vO)*(.55+.45*fold)*(.6+.6*smoothstep(0.,.5,r)); c+=vC*smoothstep(.26,.10,r)*vO*.9; gl_FragColor=vec4(film(mist(c,vP)),smoothstep(0.,.06,d)); }`,
    }),
  );
  leaves.frustumCulled = heads.frustumCulled = false;
  heads.renderOrder = 3;
  scene.add(leaves, heads);

  // ---- light on the floor in front of each opening
  const NX = 18,
    NY = 5,
    fp = [],
    fu = [],
    fc = [],
    fi = [];
  doors.forEach(({ s, light, ground }, i) => {
    const o = fp.length / 3;
    for (let y = 0; y <= NY; y++)
      for (let x = 0; x <= NX; x++) {
        const k = y / NY,
          t = ((x / NX) * 2 - 1) * (HALF + k * 0.9),
          q = -0.32 - k * 2.5,
          v = spot(s, t, q, 0),
          z = ground ? 0 : h(clamp(uAt(v.x, -v.z, s.u), 0, 9));
        fp.push(v.x, z + 0.028, v.z);
        fu.push((x / NX) * 2 - 1, k);
        fc.push(...light, i);
      }
    for (let y = 0; y < NY; y++)
      for (let x = 0; x < NX; x++) {
        const a = o + y * (NX + 1) + x;
        fi.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
      }
  });
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
  fg.setAttribute('col', new THREE.Float32BufferAttribute(fc, 4));
  fg.setIndex(fi);
  const spill = new THREE.Mesh(
    fg,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute vec4 col; uniform float wake[7]; varying vec2 vU; varying vec3 vC, vP; void main(){ vU=uv; vC=col.rgb*(col.a>6.5?1.:.35+.65*wake[int(col.a+.5)]); vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform sampler2D noise; uniform float time, expo; varying vec2 vU; varying vec3 vC, vP; void main(){ float a=(1.-vU.y)*(1.-vU.y)*smoothstep(1.,.62,abs(vU.x)); float leaf=smoothstep(.42,.62,texture2D(noise,vP.xz*.24+vec2(sin(time*.4)*.012,time*.004)).r); gl_FragColor=vec4(vC*vec3(1.,.72,.44)*a*(.30+.42*leaf)*expo,1.); }',
    }),
  );
  spill.frustumCulled = false;
  spill.renderOrder = 2;
  scene.add(spill);

  // ---- the ring that shows what is inside
  const signs = document.createElement('canvas');
  signs.width = 1024;
  signs.height = 512;
  const x = signs.getContext('2d'),
    map = new THREE.CanvasTexture(signs);
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  const PW = 512,
    PH = 128,
    paint = (i, d) => {
      const X = (i % 2) * PW,
        Y = Math.floor(i / 2) * PH;
      x.clearRect(X, Y, PW, PH);
      x.fillStyle = '#14100c';
      x.beginPath();
      x.roundRect(X + 4, Y + 4, PW - 8, PH - 8, 58);
      x.fill();
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#fff1d8';
      x.font = `700 54px ${font}`;
      x.fillText(ROOMS[i].name, X + PW / 2, Y + 46, PW - 60);
      x.fillStyle = '#f4b45f';
      x.font = `600 38px ${font}`;
      x.fillText(d ? `from ${money(d.price)}` : '', X + PW / 2, Y + 94, PW - 60);
    };
  const FRESNEL = (col) =>
    new THREE.ShaderMaterial({
      uniforms: { ...U, col: { value: new THREE.Vector3(...col) }, on: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying vec2 vU; void main(){ vU=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform vec3 col; uniform float time, on, expo; varying vec2 vU; void main(){ float r=length(vU)/.56, a=atan(vU.y,vU.x); float line=smoothstep(.055,.0,abs(r-.86)); float run=.45+.9*pow(.5+.5*cos(a-time*1.6),6.)+.9*pow(.5+.5*cos(a-time*1.6+3.14),6.); float glow=exp(-abs(r-.86)*13.)*.5; float in_=smoothstep(.86,.2,r)*.10; gl_FragColor=vec4((col*(line*1.5+glow)*run+col*in_)*on*smoothstep(1.,.93,r)*expo,1.); }',
    });
  const rings = shops.map((s, i) => {
    const g = new THREE.Group(),
      list = s.items,
      cheap = [...list].sort((a, b) => a.d.price - b.d.price)[0];
    paint(i, cheap?.d);
    g.position.copy(spot(s, -HALF - 0.8, -1.02, s.z + (i === 6 ? 1.95 : 2.12)));
    scene.add(g);
    const dark = new THREE.Mesh(
      new THREE.CircleGeometry(0.47, 48),
      new THREE.MeshBasicMaterial({ color: '#100c09', transparent: true, opacity: 0.86, depthWrite: false }),
    );
    dark.position.z = -0.04;
    dark.renderOrder = 5;
    g.add(dark);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.56, 48), FRESNEL(bloomOf(ROOMS[i])));
    disc.position.z = -0.02;
    disc.renderOrder = 6;
    g.add(disc);
    const pic = list.map((it) => {
      const k = 0.62 / Math.max(it.w, it.h),
        m = new THREE.Mesh(shop.plane(it.w * k, it.h * k, it.cell), shop.quadMat(shop.atlas, 0));
      m.position.y = (-it.h * k) / 2;
      m.renderOrder = 7;
      m.visible = false;
      g.add(m);
      return m;
    });
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 0.27),
      new THREE.ShaderMaterial({
        uniforms: { ...U, map: { value: map } },
        transparent: true,
        side: THREE.DoubleSide,
        vertexShader:
          'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vP; ${FINISH} void main(){ vec4 t=texture2D(map,vU); if(t.a<.04) discard; gl_FragColor=vec4(film(mist(pow(t.rgb,vec3(2.2))*1.1,vP)),t.a); }`,
      }),
    );
    const uv = plate.geometry.attributes.uv,
      u0 = (i % 2) * 0.5,
      v1 = 1 - Math.floor(i / 2) * 0.25;
    for (let k = 0; k < 4; k++) uv.setXY(k, u0 + uv.getX(k) * 0.5, v1 - (1 - uv.getY(k)) * 0.25);
    plate.position.set(0, -0.62, 0.03);
    plate.renderOrder = 8;
    g.add(plate);
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.35, 0.3).translate(0, -0.05, 0),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.userData.shop = i;
    g.add(hit);
    return { g, disc, pic, list, hit, at: i, t: i * 0.7, s, i, y: g.position.y };
  });
  map.needsUpdate = true;

  let time = 0;
  return {
    hits: rings.map((r) => r.hit),
    /** The product a ring is showing right now. */
    showing: (i) => rings[i].list[rings[i].at % rings[i].list.length],
    step(dt, eye, calm) {
      time += dt;
      windows.forEach((w, k) => {
        const i = shops.length + k,
          want = clamp(1 - (w.it.pos.distanceTo(eye) - 3.6) / 5, 0, 1);
        open[i] += (want - open[i]) * (1 - Math.exp(-dt * 2.5));
      });
      for (const r of rings) {
        const d = r.g.position.distanceTo(eye),
          // the ring gives way when you are right under it
          want = clamp(1 - (d - 3.2) / 5, 0, 1);
        r.g.visible = d < 24 && r.list.length > 0;
        open[r.i] += (want - open[r.i]) * (1 - Math.exp(-dt * 2.5));
        if (!r.g.visible) continue;
        r.g.rotation.y = Math.atan2(eye.x - r.g.position.x, eye.z - r.g.position.z);
        r.g.position.y = r.y + (calm ? 0 : Math.sin(time * 0.9 + r.i) * 0.03);
        // a little larger from afar, so you can tell from down the walkway what is sold here
        r.g.scale.setScalar(clamp((d - 0.5) / 1.1, 0.001, 1) * clamp(0.75 + d / 14, 1, 1.45));
        if ((r.t += dt) > 2.8 && !calm) {
          r.t = 0;
          r.at++;
        }
        const n = r.list.length;
        r.pic.forEach((m, j) => {
          const on = j === r.at % n;
          m.visible = on;
          if (!on) return;
          const k = calm ? 1 : clamp(r.t / 0.45, 0, 1),
            out = calm ? 1 : clamp((2.8 - r.t) / 0.3, 0, 1),
            e = (1 - (1 - k) ** 3) * out;
          m.scale.setScalar(Math.max(0.001, e));
          m.position.y = (-r.list[j].h * (0.62 / Math.max(r.list[j].w, r.list[j].h)) * e) / 2;
          m.material.uniforms.glow.value = 0.35;
        });
      }
    },
  };
}
