// The rooms between the shops are show windows. Each holds one product, larger than life, with
// the reason it is there: the numbers Shopli recorded for it.
import * as THREE from 'three';
import { U, FINISH } from './world';
import { RO, SHOP_U, V, h, th, clamp } from './core';
import { STOCK, money } from './stock';

const KIND = {
  drop: { head: 'Biggest price drop', more: 'Price drop', col: [1, 0.66, 0.2], paint: '#f4b45f' },
  trending: { head: 'Rising fastest', more: 'Rising fast', col: [1, 0.36, 0.22], paint: '#ff8d6b' },
  best: { head: 'Bought most', more: 'Best seller', col: [0.3, 0.86, 0.66], paint: '#8fe3bd' },
};
const why = (d) =>
  d.tag === 'drop'
    ? `${money(d.price)}, usually ${money(d.usual)}`
    : d.tag === 'trending'
      ? `${money(d.price)}, sells ${d.surge}× faster`
      : `${money(d.price)}, ${d.day} sold a day`;

/** One of each kind in turn, the strongest first, and no product twice. */
function pick(n) {
  const l = {
      drop: STOCK.filter((d) => d.tag === 'drop').sort((a, b) => a.price / a.usual - b.price / b.usual),
      trending: STOCK.filter((d) => d.tag === 'trending').sort((a, b) => b.surge - a.surge),
      best: STOCK.filter((d) => d.tag === 'best').sort((a, b) => b.day - a.day),
    },
    out = [];
  for (let i = 0; out.length < n && i < n * 3; i++) {
    const d = l[['best', 'trending', 'drop'][i % 3]].shift();
    if (d) out.push({ d, first: i < 3 });
  }
  return out;
}

export function buildWindows(scene, shop, font) {
  const shown = pick(SHOP_U.length),
    c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }),
    x = c.getContext('2d'),
    ROW = 170;
  shown.forEach(({ d, first }, i) => {
    const k = KIND[d.tag];
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = k.paint;
    x.font = `700 74px ${font}`;
    x.fillText(first ? k.head : k.more, 512, i * ROW + 52, 1000);
    x.fillStyle = '#fff1d8';
    x.font = `600 52px ${font}`;
    x.fillText(why(d), 512, i * ROW + 122, 1000);
  });
  const map = new THREE.CanvasTexture(c);
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;

  const list = shown.map(({ d }, i) => {
    const u = SHOP_U[i] + 1 / 6,
      a = th(u),
      z = h(u),
      cos = Math.cos(a),
      sin = Math.sin(a),
      at = (q, up) => V(cos * (RO + q), sin * (RO + q), z + up),
      face = Math.atan2(-cos, sin),
      cell = shop.cells[d.kind],
      col = KIND[d.tag].col,
      S = 1.5,
      w = cell[4] > 1 ? S : S * cell[4],
      hh = cell[4] > 1 ? S / cell[4] : S,
      g = new THREE.Group();
    g.position.copy(at(1.5, 0.62));
    g.rotation.y = face;
    const mt = shop.quadMat(shop.atlas, 0),
      m = new THREE.Mesh(shop.plane(w, hh, cell), mt),
      spin = new THREE.Group();
    m.renderOrder = 4;
    spin.add(m);
    if (cell[5] === 'frame') {
      const f = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.07, hh + 0.07, 0.05),
        new THREE.MeshBasicMaterial({ color: '#1b1510' }),
      );
      f.position.set(0, hh / 2, -0.03);
      spin.add(f);
    }
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(1.3, w), 1.8, 0.4).translate(0, 0.7, 0),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    g.add(spin, hit);
    scene.add(g);

    // a sun of light behind it, slowly turning
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 64),
      new THREE.ShaderMaterial({
        uniforms: { ...U, col: { value: new THREE.Vector3(...col) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vU; void main(){ vU=position.xy/1.75; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'uniform vec3 col; uniform float time, expo; varying vec2 vU; void main(){ float r=length(vU), a=atan(vU.y,vU.x); float ray=pow(.5+.5*cos(a*14.+time*.25),3.)*.6+pow(.5+.5*cos(a*9.-time*.17),5.)*.6; float ring=smoothstep(.02,.0,abs(r-.80))*(.5+.9*pow(.5+.5*cos(a-time*.9),5.)); gl_FragColor=vec4(col*((ray*.34+.24)*smoothstep(1.,.15,r)+ring*1.1)*expo,1.); }',
      }),
    );
    sun.position.copy(at(2.1, 1.5));
    sun.rotation.y = face;
    sun.renderOrder = 3;
    scene.add(sun);
    // the plinth it stands on
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.95, 0.6, 56, 1).translate(0, 0.3, 0),
      new THREE.ShaderMaterial({
        uniforms: { ...U, col: { value: new THREE.Vector3(...col) } },
        vertexShader:
          'varying vec3 vP, vN, vL; void main(){ vL=position; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader: `uniform vec3 col; varying vec3 vP, vN, vL; ${FINISH} void main(){ vec3 n=normalize(vN), v=normalize(eye-vP); float top=step(.5,n.y), r=length(vL.xz); float rim=top*smoothstep(.74,.80,r)+(1.-top)*(smoothstep(.55,.59,vL.y)+smoothstep(.05,.0,vL.y)*.6); vec3 c=(vec3(.030,.024,.019)+col*.012)*(.5+.6*max(dot(n,v),0.)+top)+col*(rim*1.3+top*.16*smoothstep(.85,.0,r)+(1.-top)*.10*vL.y); gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
      }),
    );
    base.position.copy(at(1.5, 0.01));
    scene.add(base);
    // why it stands here
    const geo = new THREE.PlaneGeometry(2.5, (2.5 * ROW) / 1024),
      uv = geo.attributes.uv;
    for (let k = 0; k < 4; k++) uv.setY(k, 1 - (i * ROW + (uv.getY(k) ? 0 : ROW)) / 1024);
    const text = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { ...U, map: { value: map } },
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }',
        fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vP; ${FINISH} void main(){ vec4 t=texture2D(map,vU); if(t.a<.02) discard; gl_FragColor=vec4(film(mist(pow(t.rgb,vec3(2.2))*1.25,vP)),t.a); }`,
      }),
    );
    text.position.copy(at(1.0, 2.52));
    text.rotation.y = face;
    text.renderOrder = 6;
    scene.add(text);

    const it: any = {
      d,
      g,
      spin,
      m,
      mt,
      hit,
      w,
      h: hh,
      shop: -2,
      face,
      pos: g.position.clone().setY(g.position.y + hh / 2),
      cell,
      lure: 0,
      size: 1,
      first: 0.4,
      // where you stand to look at it
      spot: {
        x: cos * (RO - 1.45),
        y: sin * (RO - 1.45),
        z,
        u,
        zone: 'ramp',
        face: Math.atan2(cos, -sin),
        pitch: -0.08,
      },
    };
    hit.userData.item = it;
    shop.items.push(it);
    return { it, a, u, z, col, parts: [g, sun, base, text], y: g.position.y };
  });
  let time = 0;
  return {
    list,
    step(dt, eye, calm) {
      time += dt;
      for (const w of list) {
        const near = w.it.pos.distanceTo(eye) < 24;
        for (const p of w.parts) p.visible = near;
        if (!near || calm) continue;
        w.it.g.position.y = w.y + 0.05 + 0.04 * Math.sin(time * 0.9 + w.u * 9);
        // a frame cannot turn to you all the way, so it sways
        if (w.it.cell[5] === 'frame')
          w.it.g.rotation.y = w.it.face + clamp(Math.sin(time * 0.5 + w.u) * 0.3, -0.3, 0.3);
      }
    },
  };
}
