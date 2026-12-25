// Shop signs, products on the shelves and their price tags.
import * as THREE from 'three';
import { U, FINISH, load } from './world';
import { RO, V, th, FALL } from './core';
import { STOCK, ROOMS, goodsOf, money } from './stock';
import { loadGoods } from './goods';
import { lookOf } from './rooms';
/** What a price tag says under the price. Every word of it is a number we recorded. */
const tagLine = (d) =>
  d.tag === 'drop' ? `usual ${money(d.usual)}` : d.tag === 'trending' ? `sells ${d.surge}× faster` : `${d.day} a day`;
const quadMat = (map, warm = 1) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: map }, glow: { value: 0 } },
    side: THREE.DoubleSide,
    transparent: true,
    vertexShader:
      'attribute vec2 q; varying vec2 vU; varying vec3 vP; varying vec2 vQ; void main(){ vU=uv; vQ=q; vec4 m=modelMatrix*vec4(position,1.); vP=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }',
    fragmentShader: `uniform sampler2D map; uniform float glow; varying vec2 vU,vQ; varying vec3 vP; ${FINISH} void main(){ vec4 t=texture2D(map,vU); if(t.a<.04) discard; vec3 c=pow(t.rgb,vec3(2.2))*vec3(${warm ? '.80,.74,.66' : '1.,1.,1.'})*(1.+glow*.8); gl_FragColor=vec4(film(mist(c*.86,vP)),t.a); }`,
  });
const canvasTex = (w, h, draw) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d'), c);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
};
const plane = (w, h, [u0, v0, u1, v1]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0], 3),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2));
  g.setAttribute('q', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
/** Boxes on the back shelves, as bright as the lights of their shop. */
const boxes = (map) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: map } },
    side: THREE.DoubleSide,
    vertexShader:
      'attribute vec2 q; attribute vec4 col; uniform float wake[7]; attribute vec4 cell; varying vec2 vA, vB, vQ; varying vec3 vP, vC; void main(){ vQ=q; vA=cell.xy; vB=cell.zw; vC=col.rgb*(.22+.62*wake[int(col.a+.5)]); vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; varying vec2 vA, vB, vQ; varying vec3 vP, vC; ${FINISH} void main(){ vec3 c=vC; if(vQ.x>-2.){ float e=max(c.r,max(c.g,c.b))+.001; vec2 a=vQ; if(a.x>0.&&a.x<1.&&a.y>0.&&a.y<1.){ vec4 t=texture2D(map,mix(vA,vB,a)); c=mix(c,pow(t.rgb,vec3(2.2))*(.16+.5*smoothstep(.1,.7,e)),t.a); } } gl_FragColor=vec4(film(mist(c,vP)),1.); }`,
  });
export async function buildShops(scene, info, FONT) {
  const { atlas, cells } = await loadGoods();
  atlas.colorSpace = THREE.NoColorSpace;
  atlas.anisotropy = 4;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.needsUpdate = true;
  const items = [],
    best = goodsOf({ id: 'lookout' }),
    hero = STOCK.filter((d) => d.usual).sort((a, b) => b.usual - b.price - (a.usual - a.price))[0] || best[0],
    place = [];
  info.shops.forEach((s, i) => {
    const list = goodsOf(ROOMS[i]);
    s.info = ROOMS[i];
    s.sold = list.reduce((n, d) => n + d.day, 0);
    s.items = [];
    s.a = th(s.u);
    // The product to notice first stands in the middle of the table.
    const order = [1, 0, 2, 4, 5, 3, 6];
    list.forEach((d, n) => {
      let [x, y, z] = s.slots[order[n]];
      if (order[n] < 3) {
        const f = 0.76,
          mx = s.slots[1][0],
          my = s.slots[1][1];
        x = mx + (x - mx) * f;
        y = my + (y - my) * f;
      }
      place.push({
        d,
        x,
        y,
        z,
        shop: i,
        face: Math.atan2(-Math.cos(s.a), Math.sin(s.a)),
        table: order[n] < 3,
        star: n === 0,
      });
    });
  });
  place.push({
    d: hero,
    x: Math.cos(FALL) * 14.7,
    y: Math.sin(FALL) * 14.7,
    z: 0.785,
    shop: -1,
    face: Math.atan2(-Math.cos(FALL), Math.sin(FALL)),
    cave: true,
  });
  // the rest of the stock, in rows along the back wall
  const back = { p: [], uv: [], q: [], col: [], ix: [] },
    paint = new THREE.Color(),
    /** A box with the product's picture on its front. */
    put = (x, y, z, face, w, hh, c, shop, n) => {
      const dx = Math.cos(face),
        dz = -Math.sin(face),
        fx = Math.sin(face),
        fz = Math.cos(face),
        W = (w + 0.07) / 2,
        H = hh + 0.07,
        D = 0.1 + (n % 3) * 0.02,
        v = V(x, y, z),
        at = (a, b, f) => [v.x + dx * a * W + fx * f * D, v.y + b * H, v.z + dz * a * W + fz * f * D];
      paint.set(lookOf(ROOMS[shop]).box);
      const [cr, cg, cb] = [paint.r, paint.g, paint.b].map((k) => k * (0.72 + 0.14 * (n % 3)));
      const side = (corners, dark, front) => {
        const o = back.p.length / 3;
        corners.forEach((q) => back.p.push(...at(q[0], q[1], q[2])));
        for (let i = 0; i < 4; i++) back.col.push(cr * dark, cg * dark, cb * dark, shop);
        for (let i = 0; i < 4; i++) back.uv.push(c[0], c[1], c[2], c[3]);
        const e = 0.035 / w,
          t = 0.035 / hh;
        back.q.push(...(front ? [-e, -t, 1 + e, -t, 1 + e, 1 + t, -e, 1 + t] : [-9, -9, -9, -9, -9, -9, -9, -9]));
        back.ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
      };
      side(
        [
          [-1, 0, 1],
          [1, 0, 1],
          [1, 1, 1],
          [-1, 1, 1],
        ],
        1,
        true,
      );
      side(
        [
          [1, 0, 1],
          [1, 0, -1],
          [1, 1, -1],
          [1, 1, 1],
        ],
        0.5,
        false,
      );
      side(
        [
          [-1, 0, -1],
          [-1, 0, 1],
          [-1, 1, 1],
          [-1, 1, -1],
        ],
        0.5,
        false,
      );
      side(
        [
          [-1, 1, 1],
          [1, 1, 1],
          [1, 1, -1],
          [-1, 1, -1],
        ],
        1.25,
        false,
      );
    };
  info.shops.forEach((s, i) => {
    const list = goodsOf(ROOMS[i]),
      B = RO + 4.6,
      c0 = Math.cos(s.a),
      s0 = Math.sin(s.a),
      face = Math.atan2(-c0, s0);
    let n = i;
    for (const z of [0.845, 1.45, 2.08])
      for (const bay of [-1, 1]) {
        const d0 = list[n++ % list.length],
          d1 = list[(n + 1) % list.length];
        for (const [d, half] of [
          [d0, -1],
          [d1, 1],
        ]) {
          const c = cells[d.kind],
            S = 0.4 * 1.02,
            ar = c[4],
            w = ar > 1 ? S : S * ar,
            hh = ar > 1 ? S / ar : S,
            k = Math.min(3, Math.floor(1.14 / (w + 0.13)));
          const taken = place
            .filter((p) => p.shop === i && !p.table && Math.abs(p.z - s.z - z) < 0.1)
            .map((p) => (p.x - c0 * RO) * s0 - (p.y - s0 * RO) * c0);
          for (let j = 0; j < k; j++) {
            const x = bay * 1.72 + half * 0.6 + (j - (k - 1) / 2) * (w + 0.115);
            if (taken.some((t) => Math.abs(t - x) < 0.36 + w / 2)) continue;
            const y = B - 0.2;
            put(c0 * y + s0 * x, s0 * y - c0 * x, s.z + z, face, w, hh, c, i, n + j);
          }
        }
      }
  });
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(back.p, 3));
    g.setAttribute('cell', new THREE.Float32BufferAttribute(back.uv, 4));
    g.setAttribute('q', new THREE.Float32BufferAttribute(back.q, 2));
    g.setIndex(back.ix);
    g.setAttribute('col', new THREE.Float32BufferAttribute(back.col, 4));
    const m = new THREE.Mesh(g, boxes(atlas));
    m.renderOrder = 3;
    m.frustumCulled = false;
    scene.add(m);
  }
  // price tags, with the one thing our records say about the product under the price
  const COL = 6,
    TW = 170,
    TH = 100,
    TAG = { drop: '#f4b45f', trending: '#ff8d6b', best: '#efeadd' },
    tag = canvasTex(1024, 1024, (x) => {
      place.forEach(({ d }, i) => {
        const X = (i % COL) * TW,
          Y = Math.floor(i / COL) * TH;
        x.fillStyle = TAG[d.tag];
        x.beginPath();
        x.roundRect(X + 3, Y + 3, TW - 6, TH - 6, 12);
        x.fill();
        x.fillStyle = '#17130b';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.font = `700 42px ${FONT}`;
        x.fillText(money(d.price), X + TW / 2, Y + 36, TW - 20);
        x.font = `600 28px ${FONT}`;
        x.fillText(tagLine(d), X + TW / 2, Y + 74, TW - 18);
      });
    });
  const tagMat = quadMat(tag, 0),
    frame = new THREE.MeshBasicMaterial({ color: '#1b1510' });
  const shade = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 vU; void main(){ float a=smoothstep(1.,0.,dot(vU,vU)); gl_FragColor=vec4(.03,.02,.01,a*.55); }',
    }),
    sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  place.forEach((p, i) => {
    const c = cells[p.d.kind],
      ar = c[4],
      S = 0.4 * (p.table ? 1.12 : 1) * (p.cave ? 1.25 : 1),
      w = ar > 1 ? S : S * ar,
      hh = ar > 1 ? S / ar : S,
      g = new THREE.Group(),
      pos = V(p.x, p.y, p.z);
    g.position.copy(pos);
    g.rotation.y = p.face;
    const mt = quadMat(atlas),
      m = new THREE.Mesh(plane(w, hh, c), mt);
    m.position.y = c[5] === 'frame' ? 0.02 : 0.005;
    m.renderOrder = 4;
    const spin = new THREE.Group();
    spin.add(m);
    g.add(spin);
    if (c[5] === 'frame') {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, hh + 0.03, 0.022), frame);
      f.position.set(0, hh / 2 + 0.02, -0.014);
      spin.add(f);
    }
    {
      const b = new THREE.Mesh(sg, shade);
      b.scale.set(w * 1.35, 1, 0.24);
      b.position.set(0, 0.004, -0.02);
      b.renderOrder = 3;
      g.add(b);
    }
    const T = p.d.tag === 'best' ? 0.19 : 0.22,
      t = new THREE.Mesh(
        plane(T, (T * TH) / TW, [
          ((i % COL) * TW) / 1024,
          1 - (Math.floor(i / COL) * TH + TH) / 1024,
          ((i % COL) * TW + TW) / 1024,
          1 - (Math.floor(i / COL) * TH) / 1024,
        ]),
        tagMat,
      );
    t.position.set(0, 0.004, p.table ? 0.2 : 0.14);
    t.rotation.x = -0.35;
    t.renderOrder = 5;
    if (!p.cave) g.add(t);
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.46, w), Math.max(0.42, hh), 0.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = hh / 2;
    g.add(hit);
    scene.add(g);
    const it = {
      d: p.d,
      g,
      spin,
      m,
      mt,
      hit,
      w,
      h: hh,
      shop: p.shop,
      cave: p.cave,
      face: p.face,
      pos: pos.clone().setY(pos.y + hh / 2),
      cell: c,
      lure: 0,
      lift: 0,
      star: p.star,
      plan: p,
    };
    hit.userData.item = it;
    items.push(it);
    if (p.shop >= 0) info.shops[p.shop].items.push(it);
  });
  // shop names, lit from behind, on the dark band over each opening
  const sign = canvasTex(1024, 1024, (x) => {
      ROOMS.forEach((s, i) => {
        x.fillStyle = '#fff1d8';
        x.textBaseline = 'middle';
        x.textAlign = 'left';
        x.font = `600 104px ${FONT}`;
        x.fillText(s.name, 10, i * 140 + 72);
        const w = x.measureText(s.name).width;
        x.fillStyle = '#d9b98a';
        x.font = `450 52px ${FONT}`;
        x.fillText(s.what, 50 + w, i * 140 + 80, 960 - w);
      });
    }),
    sm = quadMat(sign, 0);
  sign.generateMipmaps = true;
  sign.minFilter = THREE.LinearMipmapLinearFilter;
  sm.uniforms.glow.value = 1.4;
  sm.depthWrite = false;
  info.shops.forEach((s, i) => {
    const H = i === 6 ? 2.6 : 3,
      W = 2.5,
      m = new THREE.Mesh(plane(W, (W * 140) / 1024, [0, 1 - (i * 140 + 140) / 1024, 1, 1 - (i * 140) / 1024]), sm),
      c = Math.cos(s.a),
      q = Math.sin(s.a),
      side = -0.9;
    m.position.copy(V(c * (RO - 0.44) + q * side, q * (RO - 0.44) - c * side, s.z + H - 0.09));
    m.rotation.y = Math.atan2(-c, q);
    m.renderOrder = 5;
    scene.add(m);
  });
  return {
    items,
    hero,
    rising: items.filter((it) => it.d.tag === 'trending' && it.shop >= 0),
    cells,
    atlas,
    quadMat,
    plane,
  };
}
