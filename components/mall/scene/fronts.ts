// What calls you in from the walkway: a garland with blossoms round every opening, light that
// falls out onto the floor, and a lit sign over it.
import * as THREE from 'three';
import { U, FINISH } from './world';
import { RO, V, h, uAt, clamp } from './core';
import { ICONS, type IconName } from '../icons';
import { ROOMS } from './stock';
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
const HALF = 2.98;

/** `windows` are the show windows between the shops. They get the same welcome, without a sign. */
export function buildFronts(scene, shops, windows, font) {
  const doors = [
      ...shops.map((s, i) => ({
        s,
        col: bloomOf(ROOMS[i]),
        light: lookOf(ROOMS[i]).light,
        ground: true,
        low: i === 6,
      })),
      ...windows.map((w) => ({
        s: w,
        col: w.col,
        light: w.col.map((c) => 0.35 + 0.75 * c),
        ground: false,
        low: false,
      })),
    ],
    open = new Float32Array(doors.length),
    spot = (s, t, q, z) => {
      const c = Math.cos(s.a),
        n = Math.sin(s.a);
      return V(c * (RO + q) + n * t, n * (RO + q) - c * t, z);
    },
    top = (d) => (d.low ? 2.44 : 2.82);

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
          W = i < shops.length ? HALF : 2.16;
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

  // ---- the sign over each opening: what it is, in one word and one picture
  const SW = 1536,
    ROW = 216,
    c = Object.assign(document.createElement('canvas'), { width: SW, height: ROW * 7 }),
    x = c.getContext('2d');
  shops.forEach((s, i) => {
    const room = ROOMS[i],
      [r, g, b] = bloomOf(room).map((v) => Math.round(255 * Math.pow(Math.min(1, v * 0.9 + 0.1), 0.45)));
    x.save();
    x.translate(0, i * ROW);
    x.textBaseline = 'middle';
    x.font = `700 128px ${font}`;
    const name = Math.min(700, x.measureText(room.name).width),
      left = (SW - name - 170) / 2;
    x.fillStyle = '#fff4de';
    x.fillText(room.name, left + 170, 84, 700);
    x.font = `600 58px ${font}`;
    x.fillStyle = `rgb(${r},${g},${b})`;
    x.fillText(room.what, left + 172, 172, 800);
    x.translate(left, 36);
    x.scale(5.6, 5.6);
    x.lineWidth = 1.7;
    x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = `rgb(${r},${g},${b})`;
    x.stroke(new Path2D(ICONS[room.id as IconName] ?? ICONS.store));
    x.restore();
  });
  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 4;
  const NS = 14,
    signs = shops.map((s, i) => {
      const low = i === 6,
        H = low ? 0.56 : 0.93,
        W = (H * SW) / ROW / 2,
        z0 = s.z + (low ? 2.6 : 3.02),
        p = [],
        uv = [],
        ix = [];
      for (let k = 0; k <= NS; k++) {
        const e = k / NS,
          a = s.a - ((e * 2 - 1) * W) / (RO - 0.24);
        for (const y of [0, 1]) {
          // leaning out a little at the top, towards the people below
          const v = V(Math.cos(a) * (RO - 0.2 - y * 0.14), Math.sin(a) * (RO - 0.2 - y * 0.14), z0 + y * H);
          p.push(v.x, v.y, v.z);
          uv.push(e, 1 - (i + 1 - y) / 7);
        }
        if (k) {
          const o = k * 2;
          ix.push(o - 2, o, o - 1, o - 1, o, o + 1);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: { ...U, map: { value: map }, col: { value: new THREE.Vector3(...bloomOf(ROOMS[i])) } },
          side: THREE.DoubleSide,
          vertexShader:
            'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
          fragmentShader: `uniform sampler2D map, noise; uniform vec3 col; uniform float time, wake[7]; varying vec2 vU; varying vec3 vP; ${FINISH} void main(){ float w=wake[${i}], y=fract(vU.y*7.); vec4 t=texture2D(map,vU); float slat=abs(fract(vU.x*46.)-.5)*2.; vec3 c=(vec3(.018,.015,.012)+col*.020)*(.45+.75*smoothstep(1.,.2,slat))*(.8+.5*texture2D(noise,vU*vec2(9.,3.)).r); float edge=smoothstep(.055,.02,y)+smoothstep(.945,.98,y); c+=col*edge*(.35+.65*w)*(.75+.25*sin(vU.x*9.-time*.8)); c+=col*exp(-y*5.)*.05*w; c=mix(c,pow(t.rgb,vec3(2.2))*(.62+.75*w),t.a); gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 3;
      m.userData.shop = i;
      scene.add(m);
      return m;
    });

  return {
    /** The signs, to tap on. */
    hits: signs,
    step(dt, eye) {
      const ease = 1 - Math.exp(-dt * 2.5);
      shops.forEach((s, i) => {
        const d = Math.hypot(eye.x - Math.cos(s.a) * RO, eye.z + Math.sin(s.a) * RO, (eye.y - s.z - 1.6) * 1.5);
        open[i] += (clamp(1.1 - (d - 2.5) / 9, 0.25, 1) - open[i]) * ease;
      });
      windows.forEach((w, k) => {
        const i = shops.length + k;
        open[i] += (clamp(1 - (w.it.pos.distanceTo(eye) - 3.6) / 5, 0, 1) - open[i]) * ease;
      });
    },
  };
}
