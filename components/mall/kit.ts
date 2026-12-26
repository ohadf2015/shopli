// Loads the mall and puts its parts together. People come last: the place opens without them
// and they walk in a moment later.
import * as THREE from 'three';
import { PLINTH } from './scene/core';
import { buildWorld, buildAir, setBase, U } from './scene/world';
import { buildShops } from './scene/shops';
import { buildFlora, rng } from './scene/flora';
import { buildLiving } from './scene/living';
import { buildCave, makeDrops } from './scene/cave';
import { buildTrail } from './scene/trail';
import { buildWay } from './scene/way';
import { buildRooms, setRooms } from './scene/rooms';
import { buildFronts } from './scene/fronts';
import { buildWheels } from './scene/wheel';
import { buildWindows } from './scene/windows';
import { loadPeople } from './scene/people';
import { Crowd, setGround } from './scene/crowd';
import { setStock, REGION } from './scene/stock';
import { createPlay, lastVisit } from './play';

/** The front of a shop's table: how far in, and how high up the words on it stand. */
const FRONT = [1.2, 0.69];

/** Every visit is its own: the hour, the weather and where the closed flowers hang. */
function today(visit, seed) {
  const hour = new Date().getHours(),
    dark = hour < 7 || hour >= 17,
    r = rng(seed + 5)();
  if (visit.n === 0) return { dark, weather: dark ? 'clear' : 'gold' };
  return { dark, weather: r < 0.27 ? 'rain' : r < 0.42 ? 'mist' : r < 0.68 && !dark ? 'gold' : 'clear' };
}

export async function loadMall(day, { base, font, small, calm, onProgress }) {
  setBase(base);
  setStock(day);
  const STEPS = 18;
  let done = 0;
  const tick = () => onProgress(Math.min(0.97, 0.06 + (++done / STEPS) * 0.9));
  const part = () => new THREE.Group();
  const groups = {
    world: part(),
    air: part(),
    shops: part(),
    flora: part(),
    living: part(),
    cave: part(),
    trail: part(),
    people: part(),
    hand: part(),
  };
  await document.fonts?.load(`700 40px ${font}`).catch(() => undefined);
  const { info, solid, plants } = await buildWorld(groups.world, tick, setRooms);
  setGround(info);
  const air = buildAir(groups.air, small ? 0 : 1),
    [shop, living, cave] = await Promise.all([
      buildShops(groups.shops, info, font),
      buildLiving(groups.living, small),
      buildCave(groups.cave),
    ]);
  tick();
  const rooms = buildRooms(groups.shops, info.shops, font);
  rooms.front(FRONT[0], FRONT[1]);
  const wheels = buildWheels(groups.shops, info.shops),
    windows = buildWindows(groups.shops, shop, font),
    fronts = buildFronts(groups.shops, info.shops, windows.list, font);
  const trail = buildTrail(groups.trail, info.shops, shop.rising),
    way = buildWay(groups.trail);

  const visit = lastVisit(),
    seed = Math.floor(Math.random() * 1e9),
    { dark, weather } = today(visit, seed);
  Object.assign(living.want, {
    night: dark ? 1 : 0,
    wet: weather === 'rain' ? 1 : 0,
    haze: weather === 'mist' ? 1 : weather === 'rain' ? 0.35 : 0,
    gold: weather === 'gold' ? 1 : 0,
  });
  living.set();
  const flora = buildFlora(groups.flora, info, { seed, n: visit.n }, plants);
  // the lamp in the cave
  air.puff(1, () => [PLINTH[0] * 0.9, 1.7, -PLINTH[1] * 0.9, 1], [1, 0.62, 0.22], 0.9, 0.6, -1, 5);

  // what you hold is drawn over everything that was there before it
  const over = new THREE.Mesh(
    new THREE.PlaneGeometry(0.001, 0.001),
    new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false }),
  );
  over.renderOrder = 29;
  over.frustumCulled = false;
  over.onBeforeRender = (gl) => gl.clearDepth();
  groups.hand.add(over);
  // and a soft light stands behind it, so dark things show as well as bright ones
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { on: { value: 0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        'varying vec2 vU; void main(){ vU=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform float on; varying vec2 vU; void main(){ float r=length(vU); float a=smoothstep(1.,.25,r); gl_FragColor=vec4(mix(vec3(.93,.84,.70),vec3(1.,.975,.93),smoothstep(.9,.0,r)),a*a*.93*on); }',
    }),
  );
  halo.renderOrder = 29;
  halo.frustumCulled = false;
  halo.visible = false;
  groups.hand.add(halo);

  const kit: any = {
    groups,
    hand: groups.hand,
    halo,
    info,
    solid,
    plants,
    shop,
    air,
    living,
    cave,
    trail,
    way,
    wheels,
    fronts,
    windows,
    rooms,
    flora,
    visit,
    weather,
    calm,
    small,
    region: REGION,
    /** The size of the view in CSS pixels, and the stick the scene moves by itself. */
    view: { w: 1, h: 1 },
    stick: null,
    /** How far you have swiped through the photos of what you hold: 1 is one photo on. */
    slide: 0,
  };
  kit.play = createPlay(kit);
  kit.loadCrowd = async () => {
    await loadPeople(small ? 12 : 14);
    const crowd = new Crowd(groups.people, small ? 24 : 30, info.shops, kit.play.wantedIn);
    crowd.still(groups.people, info.bridges);
    kit.play.meetCrowd(crowd);
    return crowd;
  };
  kit.setHeight = (px) => {
    for (const o of [air.spots, living.glow, cave.lights, trail.glow, trail.sparks]) o.material.uniforms.res.value = px;
  };
  kit.makeDrops = makeDrops;
  kit.reflections = reflections(kit);
  return kit;
}

/** One picture of the hall in every direction, for wet stone, water and glass. Taken again as night falls. */
function reflections({ air, living, trail, small }) {
  const target = new THREE.WebGLCubeRenderTarget(small ? 128 : 256, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    }),
    cube = new THREE.CubeCamera(0.3, 80, target),
    leaveOut = [air.pool, air.shafts, living.rain, living.bow, trail.leaf];
  cube.position.set(0, 1.6, 0);
  let takenAt = -1;
  return {
    take(gl, scene) {
      const shown = leaveOut.map((o) => o.visible),
        expo = U.expo.value;
      leaveOut.forEach((o) => {
        o.visible = false;
      });
      U.eye.value.copy(cube.position);
      U.expo.value = 1;
      U.env.value = null;
      cube.update(gl, scene);
      leaveOut.forEach((o, i) => {
        o.visible = shown[i];
      });
      U.expo.value = expo;
      U.env.value = target.texture;
      takenAt = U.night.value;
    },
    stale: () => Math.abs(U.night.value - takenAt) > (U.night.value === living.want.night ? 0.02 : 0.34),
    dispose: () => target.dispose(),
  };
}
