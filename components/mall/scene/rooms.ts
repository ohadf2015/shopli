// What makes each shop its own place: walls, light, something that hangs over the table and
// answers a tap, and lights that run along the shelves the first time you walk in.
import * as THREE from 'three';
import { U, FINISH, REFLECT } from './world';
import { RO, V, th, TAU, clamp } from './core';
import { ROOMS } from './stock';

/** Wall pattern, colour of the light, and the front of the boxes on the shelves. */
const LOOK = {
  current: { wall: 0, light: [1.0, 0.98, 0.95], box: '#d98a4a', hang: 'rings' },
  lumen: { wall: 1, light: [0.62, 0.8, 1.15], box: '#cfd8e2', hang: 'bulbs' },
  hearth: { wall: 2, light: [1.25, 0.8, 0.55], box: '#b5543a', hang: 'fire' },
  companion: { wall: 3, light: [0.98, 1.04, 0.86], box: '#d9b45c', hang: 'balls' },
  vanity: { wall: 4, light: [1.12, 0.94, 0.92], box: '#e6c3b8', hang: 'mirror' },
  galley: { wall: 5, light: [0.9, 1.06, 1.04], box: '#e9e2d0', hang: 'pans' },
  lookout: { wall: 6, light: [1.0, 0.95, 0.92], box: '#8a6a3a', hang: 'well' },
  rising: { wall: 7, light: [1.16, 0.92, 0.78], box: '#c8573f', hang: 'bars' },
  attic: { wall: 8, light: [1.08, 0.98, 0.86], box: '#b98bb0', hang: 'birds' },
};
export const lookOf = (room) => LOOK[room.id] ?? LOOK.current;

/** Tells the walls which shop they belong to. Runs before the world is built. */
export function setRooms(shops) {
  U.shopAt.value = shops.map((s) => new THREE.Vector4(Math.cos(th(s.u)), Math.sin(th(s.u)), s.z, 0));
  U.shopWall.value = ROOMS.map((r) => lookOf(r).wall);
  U.shopLight.value = ROOMS.map((r) => new THREE.Vector3(...lookOf(r).light));
  // lit well enough to look inviting, and fully once you have walked in
  U.wake.value = shops.map(() => 0.72);
}

/** A plain lit surface that shows the hall in it. `on` is how much of its own light it gives. */
function surface(col, { metal = 0, emit = [0, 0, 0], shop = 0, each = false, run = 0 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      col: { value: new THREE.Vector3(...col) },
      emit: { value: new THREE.Vector3(...emit) },
      flash: { value: 0 },
    },
    side: THREE.DoubleSide,
    vertexShader: `${each ? 'attribute float on; attribute vec3 tint; varying vec3 vT;' : ''} varying float vOn; varying vec3 vP, vN; varying vec2 vU; void main(){ vU=uv; ${each ? 'vOn=on; vT=tint;' : 'vOn=1.;'} mat4 m=modelMatrix; ${each ? 'm=m*instanceMatrix;' : ''} vec4 p=m*vec4(position,1.); vP=p.xyz; vN=mat3(m)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform vec3 col, emit; uniform float time, flash, wake[7]; varying float vOn; ${each ? 'varying vec3 vT;' : ''} varying vec3 vP, vN; varying vec2 vU; ${FINISH} ${REFLECT} void main(){ vec3 n=normalize(vN), v=normalize(eye-vP); if(dot(n,v)<0.) n=-n; float w=wake[${shop}]; vec3 al=col${each ? '*vT' : ''}; vec3 c=al*(.34+.5*max(n.y,0.)+.5*max(dot(n,v),0.))*(.35+.75*w);
      ${metal ? `vec3 r=reflect(-v,n); float f=.35+.65*pow(1.-max(dot(n,v),0.),3.); c+=mix(vec3(1.),al*3.4,.86)*(hall(vP,r,2.)*${metal.toFixed(2)}*f+vec3(1.,.82,.6)*pow(max(r.y,0.),7.)*.5*w);` : ''}
      float k=1.; ${run ? `k=.12+1.6*pow(.5+.5*cos((vU.x-time*${run.toFixed(2)})*6.2832),14.);` : ''}
      c+=emit${each ? '*vT' : ''}*k*vOn*(w+flash)*(.5+.65*pow(max(dot(n,v),0.),1.5)); gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
  });
}
const flame = (shop) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, flash: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader:
      'varying vec2 vU; void main(){ vU=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); vec3 s=vec3(length(modelMatrix[0].xyz)); c.xy+=position.xy*s.xy; gl_Position=projectionMatrix*c; }',
    fragmentShader: `uniform sampler2D noise; uniform float time, flash, wake[7]; varying vec2 vU; void main(){ vec2 p=vec2(vU.x*2.-1.,vU.y); float n=texture2D(noise,vec2(p.x*.22,p.y*.26-time*.42)).r*.65+texture2D(noise,vec2(p.x*.6+.3,p.y*.5-time*.8)).g*.35; float w=(.78-.62*p.y)*(1.+flash*.4); float b=1.-abs(p.x+(n-.5)*.7*p.y)/w; float f=smoothstep(.0,.55,b-p.y*.62+(n-.5)*1.1)*smoothstep(0.,.08,p.y)*smoothstep(1.,.6,p.y); vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.72,.26),smoothstep(.35,1.,f*(1.25-p.y))); gl_FragColor=vec4(c*f*(.2+1.1*wake[${shop}]),1.); }`,
  });

/** One hanging thing per shop. Each returns how it moves and what a tap does to it. */
const HANG = {
  // three rings turning in one another, with light running round them
  rings(g, s) {
    const parts = [0.52, 0.4, 0.28].map((r, i) => {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.017, 10, 90),
        surface([0.36, 0.2, 0.1], { metal: 0.9, emit: [1.5, 0.55, 0.13], shop: s, run: 0.22 + i * 0.13 }),
      );
      g.add(m);
      return m;
    });
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 20, 16),
      surface([1, 0.7, 0.4], { emit: [1.3, 0.7, 0.28], shop: s }),
    );
    g.add(core);
    return (t, k) =>
      parts.forEach((m, i) => {
        m.rotation.set(t * (0.31 + i * 0.12) + k * 5, t * (0.42 - i * 0.2), i * 1.1 + k * 3);
        m.material.uniforms.flash.value = k * 1.5;
      });
  },
  // bulbs at different heights, lit one after the other
  bulbs(g, s) {
    const N = 15,
      geo = new THREE.SphereGeometry(1, 18, 14),
      on = new THREE.InstancedBufferAttribute(new Float32Array(N), 1),
      tint = new Float32Array(N * 3),
      warm = [
        [1, 0.42, 0.12],
        [0.22, 0.5, 1],
        [1, 0.62, 0.3],
      ];
    geo.setAttribute('on', on);
    const at = [],
      m = new THREE.InstancedMesh(
        geo,
        surface([0.22, 0.22, 0.22], { emit: [1.25, 1.25, 1.25], shop: s, each: true, metal: 0.5 }),
        N,
      ),
      cord = cords(N),
      M = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      const x = -1.05 + (2.1 * i) / (N - 1),
        y = 0.34 * Math.sin(i * 2.4) - 0.12 * Math.cos(i * 0.9),
        z = 0.34 * Math.cos(i * 1.9),
        r = 0.05 + 0.035 * ((i * 7) % 3);
      at.push([x, y, z]);
      M.makeScale(r, r * 1.12, r).setPosition(x, y, z);
      m.setMatrixAt(i, M);
      cord.set(i, x, y + r, z, 1.3);
      tint.set(warm[i % 3], i * 3);
    }
    geo.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
    m.frustumCulled = false;
    g.add(m, cord.mesh);
    return (t, k) => {
      for (let i = 0; i < N; i++) {
        const wave = Math.pow(0.5 + 0.5 * Math.cos((i / N) * TAU - t * 1.5), 5);
        on.setX(i, 0.16 + 0.95 * wave + k * Math.max(0, Math.sin((1 - k) * 14 - i * 0.6)) * 1.6);
      }
      on.needsUpdate = true;
    };
  },
  // a copper bowl of fire
  fire(g, s) {
    const bowl = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0.02, -0.26],
          [0.2, -0.22],
          [0.36, -0.1],
          [0.42, 0.04],
          [0.44, 0.045],
          [0.38, -0.08],
          [0.2, -0.18],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        44,
      ),
      surface([0.17, 0.055, 0.022], { metal: 0.45, shop: s }),
    );
    const mt = flame(s),
      fires = [-0.19, 0.02, 0.2].map((x, i) => {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), mt);
        f.position.set(x, -0.1, i === 1 ? 0.06 : -0.05);
        f.renderOrder = 7;
        g.add(f);
        return f;
      });
    const c = cords(3);
    for (let i = 0; i < 3; i++)
      c.set(i, Math.cos((i / 3) * TAU + 0.5) * 0.43, 0.04, Math.sin((i / 3) * TAU + 0.5) * 0.43, 1.3);
    g.add(bowl, c.mesh);
    return (t, k) => {
      mt.uniforms.flash.value = k;
      fires.forEach((f, i) =>
        f.scale.setScalar((i === 1 ? 0.62 : 0.44) * (1 + k * 0.8 + 0.06 * Math.sin(t * 7 + i * 2))),
      );
    };
  },
  // felt balls on cords: one knocks the next
  balls(g, s) {
    const cols = [
        [0.36, 0.11, 0.045],
        [0.5, 0.29, 0.05],
        [0.06, 0.14, 0.11],
        [0.42, 0.37, 0.28],
        [0.28, 0.06, 0.05],
      ],
      L = 0.95;
    const arms = cols.map((c, i) => {
      const a = new THREE.Group();
      a.position.set((i - 2) * 0.262, 0.62, 0);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.128, 26, 20), surface(c, { shop: s }));
      b.position.y = -L;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, L, 4), CORD);
      w.position.y = -L / 2;
      a.add(b, w);
      g.add(a);
      return a;
    });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.4, 8).rotateZ(Math.PI / 2), CORD);
    bar.position.y = 0.62;
    g.add(bar);
    return (t, k) => {
      const swing = Math.sin(t * 2.7) * (0.24 + k * 0.6);
      arms.forEach((a, i) => {
        a.rotation.z =
          (i === 0 ? Math.min(0, swing) : i === 4 ? Math.max(0, swing) : 0) + Math.sin(t * 0.7 + i) * 0.012;
      });
    };
  },
  // a round mirror in a ring of light
  mirror(g, s) {
    const glass = new THREE.Mesh(
        new THREE.CircleGeometry(0.44, 60),
        surface([0.24, 0.22, 0.22], { metal: 2.4, shop: s }),
      ),
      ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.475, 0.028, 12, 90),
        surface([0.8, 0.7, 0.62], { emit: [1.0, 0.62, 0.45], shop: s }),
      ),
      small = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.007, 8, 90),
        surface([0.5, 0.3, 0.16], { metal: 1.2, emit: [1.2, 0.5, 0.28], shop: s, run: 0.16 }),
      ),
      face = new THREE.Group();
    face.add(glass, ring);
    g.add(face, small);
    return (t, k) => {
      face.rotation.y = Math.sin(t * 0.55) * 0.42 + k * 6.28;
      small.rotation.set(0.25 * Math.sin(t * 0.4), Math.cos(t * 0.33) * 0.7, t * 0.1);
      ring.material.uniforms.flash.value = k;
    };
  },
  // copper pans on a rail
  pans(g, s) {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 2.1, 8).rotateZ(Math.PI / 2),
      surface([0.3, 0.2, 0.1], { metal: 0.8, shop: s }),
    );
    rail.position.y = 0.52;
    g.add(rail);
    const pans = [0.2, 0.245, 0.17, 0.225, 0.15].map((r, i) => {
      const a = new THREE.Group(),
        mt = surface(i % 2 ? [0.13, 0.125, 0.12] : [0.36, 0.11, 0.04], { metal: 0.6, shop: s }),
        body = new THREE.Mesh(
          new THREE.LatheGeometry(
            [
              [0.001, 0],
              [r * 0.86, 0],
              [r * 0.95, 0.02],
              [r, 0.085],
              [r + 0.012, 0.09],
              [r * 0.93, 0.03],
              [0.001, 0.012],
            ].map(([x, y]) => new THREE.Vector2(x, y)),
            40,
          ).rotateX(-Math.PI / 2),
          mt,
        ),
        grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.014), mt);
      a.position.set(-0.86 + i * 0.43, 0.52, 0.03);
      grip.position.y = -0.18;
      body.position.y = -0.35 - r;
      a.add(body, grip);
      a.rotation.order = 'YXZ';
      g.add(a);
      return a;
    });
    return (t, k) =>
      pans.forEach((a, i) => {
        const hit = k * Math.sin((1 - k) * 26 - i * 0.7);
        a.rotation.set(hit * 0.16, Math.sin(t * 0.5 + i * 1.7) * 0.34, Math.sin(t * 1.1 + i * 0.9) * 0.035 + hit * 0.4);
      });
  },
  // the well itself, small and in brass
  well(g, s) {
    const N = 9,
      rings = [];
    for (let i = 0; i < N; i++) {
      const r = 0.22 + 0.34 * Math.pow(i / (N - 1), 0.8),
        m = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.011, 8, 80, TAU * 0.86).rotateX(Math.PI / 2),
          surface([0.34, 0.17, 0.05], { metal: 0.6, emit: [1.1, 0.5, 0.14], shop: s, run: 0.12 }),
        );
      m.position.y = -0.42 + i * 0.095;
      g.add(m);
      rings.push(m);
    }
    const c = cords(3);
    for (let i = 0; i < 3; i++) c.set(i, Math.cos((i / 3) * TAU) * 0.55, 0.34, Math.sin((i / 3) * TAU) * 0.55, 1);
    g.add(c.mesh);
    return (t, k) =>
      rings.forEach((m, i) => {
        m.rotation.y = t * 0.22 + i * (0.42 + k * 0.5);
        m.position.y = -0.42 + i * 0.095 + k * 0.05 * Math.sin(i * 1.3 + (1 - k) * 12);
        m.material.uniforms.flash.value = k * 1.2;
      });
  },
  // bars that climb
  bars(g, s) {
    const N = 11,
      bars = Array.from({ length: N }, (_, i) => {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 1, 0.075).translate(0, 0.5, 0),
          surface([0.5, 0.16, 0.08], { metal: 0.5, emit: [0.7, 0.2, 0.06], shop: s }),
        );
        m.position.set((i - (N - 1) / 2) * 0.17, -0.45, 0);
        g.add(m);
        return m;
      });
    return (t, k) =>
      bars.forEach((m, i) => {
        m.scale.y = 0.16 + 0.066 * i + (0.08 + k * 0.4) * (0.5 + 0.5 * Math.sin(t * 1.7 - i * 0.8));
      });
  },
  // folded paper birds
  birds(g, s) {
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.16, 0.24, 0.06, -0.1], 3));
    wing.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1], 2));
    wing.computeVertexNormals();
    const cols = [
      [0.6, 0.55, 0.45],
      [0.5, 0.22, 0.3],
      [0.62, 0.42, 0.14],
      [0.2, 0.3, 0.42],
    ];
    const c = cords(8),
      birds = Array.from({ length: 8 }, (_, i) => {
        const b = new THREE.Group(),
          mt = surface(cols[i % 4], { shop: s });
        for (const side of [1, -1]) {
          const w = new THREE.Mesh(wing, mt);
          w.scale.x = side;
          b.add(w);
        }
        const x = -0.95 + i * 0.27,
          y = 0.26 * Math.sin(i * 2.2);
        b.position.set(x, y, 0.3 * Math.cos(i * 1.7));
        c.set(i, x, y, b.position.z, 1.3);
        g.add(b);
        return b;
      });
    g.add(c.mesh);
    return (t, k) =>
      birds.forEach((b, i) => {
        b.rotation.y = t * 0.3 + i + k * 4;
        const flap = Math.sin(t * (1.4 + k * 9) + i) * (0.22 + k * 0.6);
        b.children[0].rotation.z = flap;
        b.children[1].rotation.z = -flap;
      });
  },
};
const CORD = new THREE.MeshBasicMaterial({ color: '#0d0c0a' });
/** Thin cords going up to the ceiling. */
function cords(n) {
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4), CORD, n),
    M = new THREE.Matrix4();
  mesh.frustumCulled = false;
  return { mesh, set: (i, x, y, z, l) => mesh.setMatrixAt(i, M.makeScale(1, l, 1).setPosition(x, y + l / 2, z)) };
}

/** Where along the table's depth things hang, seen from the opening. */
const DEEP = 2.05;

export function buildRooms(scene, shops, font) {
  // how much sells here, on the front of the table
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }),
    x = c.getContext('2d');
  ROOMS.forEach((r, i) => {
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#f0c98c';
    x.font = `600 58px ${font}`;
    x.fillText(`${shops[i].sold.toLocaleString('en')} sold a day`, 512, i * 140 + 48, 980);
    x.fillStyle = '#b9a88c';
    x.font = `500 36px ${font}`;
    x.fillText(
      r.id === 'lookout' ? 'the five most bought, together' : 'everything in this shop, together',
      512,
      i * 140 + 104,
      980,
    );
  });
  const map = new THREE.CanvasTexture(c);
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  const list = shops.map((s, i) => {
    const g = new THREE.Group(),
      a = th(s.u),
      cos = Math.cos(a),
      sin = Math.sin(a),
      r = RO + DEEP;
    g.position.copy(V(cos * r, sin * r, s.z + 2.12));
    g.rotation.y = Math.atan2(-cos, sin);
    scene.add(g);
    const move = HANG[lookOf(ROOMS[i]).hang](g, i),
      hit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.shop = i;
    g.add(hit);
    const geo = new THREE.PlaneGeometry(1.3, (1.3 * 140) / 1024),
      uv = geo.attributes.uv;
    for (let k = 0; k < 4; k++) uv.setY(k, 1 - (i * 140 + (uv.getY(k) ? 0 : 140)) / 1024);
    const text = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { ...U, map: { value: map } },
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader: `uniform sampler2D map; uniform float wake[7]; varying vec2 vU; varying vec3 vP; ${FINISH} void main(){ vec4 t=texture2D(map,vU); if(t.a<.02) discard; gl_FragColor=vec4(film(mist(pow(t.rgb,vec3(2.2))*(.12+.95*wake[${i}]),vP)),t.a); }`,
      }),
    );
    text.renderOrder = 4;
    scene.add(text);
    // the step at the opening, with a line of light in it
    const sill = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 0.7).translate(0, -0.352, 0),
      new THREE.ShaderMaterial({
        uniforms: { ...U, warm: { value: new THREE.Vector3(...lookOf(ROOMS[i]).light) } },
        side: THREE.DoubleSide,
        vertexShader:
          'varying vec2 vU; varying vec3 vP; void main(){ vU=position.xy; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader: `uniform float wake[7]; uniform vec3 warm; varying vec2 vU; varying vec3 vP; ${FINISH} void main(){ float l=smoothstep(.022,.010,abs(vU.y+.034)); gl_FragColor=vec4(film(mist(vec3(.020,.018,.016)+warm*vec3(1.6,1.05,.6)*l*(.10+.9*wake[${i}]),vP)),1.); }`,
      }),
    );
    sill.position.copy(V(cos * (RO - 0.44), sin * (RO - 0.44), s.z));
    sill.rotation.y = g.rotation.y;
    scene.add(sill);
    return { g, move, hit, text, k: 0, i, s, cos, sin };
  });
  let t = 0;
  return {
    hits: list.map((r) => r.hit),
    list,
    /** Puts the line on the table's front once the table's depth is known. */
    front(depth, height) {
      for (const r of list) {
        r.text.position.copy(V(r.cos * (RO + depth), r.sin * (RO + depth), r.s.z + height));
        r.text.rotation.y = r.g.rotation.y;
      }
    },
    poke(i) {
      list[i].k = 1;
    },
    step(dt, eye) {
      t += dt;
      for (const r of list) {
        const near = r.g.position.distanceTo(eye);
        r.g.visible = near < 24;
        r.text.visible = near < 12;
        if (!r.g.visible) continue;
        r.k = clamp(r.k - dt / 2.2, 0, 1);
        r.move(t, r.k * r.k * (3 - 2 * r.k));
      }
    },
  };
}
