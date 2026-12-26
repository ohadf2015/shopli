// A product as a thing you could pick up: cut out of its photo and given a thickness, or, when
// its photo shows more than the product, printed on the front of a box.
import * as THREE from 'three';
import { U, FINISH } from './world';

/** Slices behind the front one, that together make the edge you see from the side. */
const SLICES = 7;

/** Shop light: from above and in front, and the colours stay those of the photo. */
const SHOW = `
  vec3 shown(vec3 tint, float light, vec3 p) {
    float d = distance(p, eye);
    vec3 lin = tint * light;
    vec3 near = pow(clamp(lin / (1. + .18 * lin * lin) , 0., 1.), vec3(1. / 2.2)) * (.35 + .65 * min(expo, 1.));
    return mix(near, film(mist(lin * .9, p)), smoothstep(9., 20., d));
  }`;

const vertex = (extra = '') =>
  `attribute float back; varying float vB; varying vec2 vU; varying vec3 vP, vN; void main(){ vU=uv; vB=back; vN=mat3(modelMatrix)*normal; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; ${extra} gl_Position=projectionMatrix*viewMatrix*m; }`;

export const cutMat = (map) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: map }, glow: { value: 0 } },
    side: THREE.DoubleSide,
    transparent: true,
    vertexShader: vertex(),
    fragmentShader: `uniform sampler2D map; uniform float glow; varying float vB; varying vec2 vU; varying vec3 vP, vN; ${FINISH} ${SHOW}
      void main(){ vec4 t=texture2D(map,vU); if(t.a<(vB>0.?.55:.06)) discard;
        vec3 n=normalize(vN), v=normalize(eye-vP); float sheen=pow(max(dot(reflect(-v,n),normalize(vec3(0.,.9,0.)+v*.5)),0.),14.)*.10;
        vec3 c=pow(t.rgb,vec3(2.2)); float light=vB>0.?.50-.22*vB:1.04+.35*glow;
        gl_FragColor=vec4(shown(c+sheen*(1.-step(.01,vB)),light,vP),vB>0.?1.:t.a); }`,
  });

export const packMat = (map, side) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: map }, glow: { value: 0 }, card: { value: new THREE.Vector3(...side) } },
    vertexShader: vertex(),
    fragmentShader: `uniform sampler2D map; uniform vec3 card; uniform float glow; varying float vB; varying vec2 vU; varying vec3 vP, vN; ${FINISH} ${SHOW}
      void main(){ vec3 n=normalize(vN), v=normalize(eye-vP); float front=step(.5,vB);
        vec3 c=front>.5?pow(texture2D(map,vU).rgb,vec3(2.2)):card;
        float light=front>.5?.98+.35*glow:.42+.75*max(n.y,0.)+.22*max(dot(n,v),0.);
        vec3 r=reflect(-v,n); float gloss=smoothstep(.55,.95,r.y)*.10+pow(max(r.y,0.),40.)*.25;
        gl_FragColor=vec4(shown(c+gloss,light,vP),1.); }`,
  });

/** A flat picture, its foot at y = 0. Set `deep` to give it slices behind. */
export function cutShape(w, h, [u0, v0, u1, v1], deep = 0) {
  const p = [],
    uv = [],
    back = [],
    ix = [],
    n = deep ? SLICES : 0;
  // from the back forwards, so the soft edge of the front one lies over the others
  for (let k = n; k >= 0; k--) {
    const f = n ? k / n : 0,
      z = deep * (0.5 - f),
      s = 1 - 0.02 * f,
      o = p.length / 3;
    p.push((-w / 2) * s, 0, z, (w / 2) * s, 0, z, (w / 2) * s, h * s, z, (-w / 2) * s, h * s, z);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    back.push(f, f, f, f);
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      p.flatMap((_, i) => (i % 3 ? [] : [0, 0, 1])),
      3,
    ),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('back', new THREE.Float32BufferAttribute(back, 1));
  g.setIndex(ix);
  return g;
}

/** A box with the photo on its front, its foot at y = 0. */
function packShape(w, h, [u0, v0, u1, v1], deep) {
  const g = new THREE.BoxGeometry(w, h, deep).translate(0, h / 2, 0),
    uv = g.attributes.uv,
    back = new Float32Array(24);
  // the fifth side of a box is the one towards you
  for (let i = 16; i < 20; i++) {
    back[i] = 1;
    uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  }
  g.setAttribute('back', new THREE.BufferAttribute(back, 1));
  return g;
}

export interface Shape {
  w: number;
  h: number;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
}

/** The product of a cell, `size` metres along its longer side. */
export function product(atlas: THREE.Texture, cell: any, size: number): Shape {
  const [, , , , ar, kind, side] = cell,
    pack = kind === 'pack',
    S = pack ? size * 0.86 : size,
    w = ar > 1 ? S : S * ar,
    h = ar > 1 ? S / ar : S;
  const mesh = pack
    ? new THREE.Mesh(packShape(w, h, cell, Math.min(w, h) * 0.32), packMat(atlas, side))
    : new THREE.Mesh(cutShape(w, h, cell, size * 0.055), cutMat(atlas));
  mesh.renderOrder = pack ? 1 : 4;
  return { w, h, mesh };
}
