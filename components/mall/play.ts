// You in the mall: walking, flying on a leaf, picking things up, opening flowers and the round
// from stop to stop. The parts of the scene are drawn elsewhere; this decides what happens.
import * as THREE from 'three';
import {
  TAU,
  RI,
  RO,
  SHOP_U,
  BRIDGE,
  WALK_TOP,
  FALL,
  FR,
  PLINTH,
  th,
  uAt,
  h,
  clamp,
  lerp,
  sm,
  angTo,
  step,
  V,
  P,
} from './scene/core';
import { U } from './scene/world';
import { route, BENCH } from './scene/crowd';
import { STOCK, BUDGET, goodsOf, money } from './scene/stock';
import { KINDS, ORDER } from './scene/flora';
import { SEEDS_FOR_FLOWER } from './scene/way';
import { useMall } from './store';
import { low } from './words';
import { makeSound } from './sound';
import { createWalk, heading } from './walk';

const EYE = 1.62;
const curve = (l) => new THREE.CatmullRomCurve3(l, false, 'centripetal');
const START = {
  x: -0.6,
  y: -11.9,
  z: 0,
  u: uAt(-0.6, -11.9, 0.5),
  zone: 'ground',
  face: heading(1.6, 15),
  pitch: 0.34,
};
const CAVE = {
  x: Math.cos(FALL) * 12.9,
  y: Math.sin(FALL) * 12.9,
  z: -0.3,
  u: uAt(PLINTH[0], PLINTH[1], 0.5),
  zone: 'ground',
  face: heading(Math.cos(FALL), Math.sin(FALL)),
  pitch: 0.05,
};
/** Close enough to the cave's lamp to pick up what stands there. */
const CAVE_ITEM = { ...CAVE, x: Math.cos(FALL) * 13.45, y: Math.sin(FALL) * 13.45, z: -0.42, pitch: -0.12 };
const TOP = { x: 3.2, y: -4.4, z: 30.2, u: 0.5, zone: 'sky', face: heading(-1.6, 4), pitch: -1.02, mode: 'sky' };
/** The big leaf at the top of the walkway. Step on it and it takes you up to the skylight. */
const PAD_U = WALK_TOP - 0.045,
  PAD = {
    x: Math.cos(th(PAD_U)) * 11.9,
    y: Math.sin(th(PAD_U)) * 11.9,
    z: h(PAD_U),
    u: PAD_U,
    zone: 'ramp',
    face: 0,
    pitch: 0.3,
  };
const INTRO = 8.5;

/** What is kept on this device between visits. */
const kept = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
const keep = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* it still works for this visit */
  }
};
export const lastVisit = () => ({ n: 0, garden: [], gifts: 0, ...kept('shopli-mall-visit', {}) });

export function createPlay(kit: any) {
  const { info, solid, shop, flora, living, trail, way, wheels, fronts, air, plants, visit, weather, calm } = kit;
  const get = useMall.getState,
    set = useMall.setState,
    byId = new Map(STOCK.map((d) => [d.id, d])),
    drops = STOCK.filter((d) => d.tag === 'drop'),
    sound = makeSound();
  const me: any = {
    x: START.x,
    y: START.y,
    z: 0,
    u: START.u,
    zone: 'ground',
    yaw: 0,
    pitch: 0.3,
    path: [],
    then: null,
    v: 0,
    vx: 0,
    vy: 0,
    w: 0,
    fast: 0,
    eye: EYE,
    bob: 0,
    peek: 0,
    peekUp: 0,
    stuck: 0,
    settle: null,
    near: false,
    seat: null,
  };
  let cam = null,
    crowd = null,
    held = null,
    fly = null,
    bloom = null,
    lastFound = null,
    shopIn = -1,
    follow = false,
    noteTimer: ReturnType<typeof setTimeout> | undefined,
    toldShop = false,
    toldLamp = false,
    toldSeeds = false,
    twin = false,
    rising = false,
    wasWet = false,
    flights = 0,
    intro = 0,
    nextAt = 34 + Math.random() * 26,
    happened = 0;
  const v1 = new THREE.Vector3(),
    v2 = new THREE.Vector3(),
    dirv = new THREE.Vector3(),
    upv = new THREE.Vector3(),
    right = new THREE.Vector3(),
    box = new THREE.Vector3(),
    ray = new THREE.Raycaster(),
    mk = { x: 200, y: 200 };

  const walk = createWalk({
      me,
      beds: info.beds,
      people: () => crowd?.list ?? [],
      inShop: () => shopIn >= 0,
      // the table you stand at, or the place you were taken to
      facing: () => {
        if (shelf < 0) return null;
        const p = spotFor(shelf);
        const s = info.shops[shelf],
          c = Math.cos(s.a) * (RO + 1.9),
          q = Math.sin(s.a) * (RO + 1.9);
        return { y: heading(c - me.x, q - me.y), p: p.pitch };
      },
    }),
    { joy, keys, clear } = walk;

  const mode = (m) => set({ mode: m });
  const is = (m) => get().mode === m;
  const later = (ms, f) => setTimeout(f, ms);

  // ---- standing at a shop's table
  /** The shop whose products you can move on with a finger, or -1. */
  let shelf = -1;
  function shelfStep() {
    if (held) return; // the table waits while you look at something
    const here = is('walk') && !held && !me.path.length && me.v < 0.6 && (shopIn >= 0 || me.near) ? me.at : -1;
    if (here !== shelf) {
      wheels.leave(shelf);
      wheels.stand(here);
      shelf = here;
    }
    const it = shelf >= 0 ? wheels.front(shelf) : null,
      was = get().front;
    if ((it?.d.id ?? null) !== was) set({ front: it?.d.id ?? null });
  }
  const onWheel = (x, y, W, H) => {
    if (shelf < 0) return false;
    ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), cam);
    ray.far = 9;
    return ray.intersectObject(wheels.boxes[shelf], false).length > 0;
  };

  /** Guided or walking by yourself. What you choose is kept for the next visit. */
  function setEasy(on: boolean, quiet = false) {
    set({ easy: on });
    walk.guide(on);
    keep('shopli-mall-easy', on);
    if (quiet) return;
    say(
      on
        ? 'Tap a shop, a product or the big button, and you are taken there.'
        : 'Put your left thumb down and push to walk. Swipe with the other to look around.',
    );
  }
  /** Walking alone for a while without getting anywhere new: offer a hand, twice at most. */
  let alone = 0,
    offers = 0;
  function helpStep(dt) {
    if (get().easy || offers > 1 || !is('walk') || me.path.length || get().sheet) return;
    alone += dt * (me.v > 0.3 ? 1 : 0.4);
    if (alone < 40 || !nextStop()) return;
    alone = 0;
    offers++;
    say(`The lit path leads to ${nextStop().name}.`, 'Take me there', goNext);
  }

  // ---- the path of light to the next stop
  let planIn = 0,
    planned = null,
    seeds = 0;
  function wayStep(dt) {
    const m = get().mode,
      on = m === 'walk' && !held;
    if (on && (planIn -= dt) < 0) {
      planIn = 0.3;
      // while you are being walked somewhere it shows that way, otherwise the way to the next stop
      const to = me.path.length ? null : (nextStop()?.at() ?? nextBud()?.stand);
      planned = me.path.length ? me.path : to ? wayTo(to) : null;
      way.plan(me, planned);
    }
    if (!on && planned) way.plan(me, (planned = null));
    way.step(dt);
    if (m === 'walk' || m === 'fly') gather();
    if (
      on &&
      !me.path.length &&
      me.zone === 'ramp' &&
      Math.hypot(me.x - PAD.x, me.y - PAD.y) < 0.75 &&
      me.z > PAD.z - 1
    )
      flyUp();
    marker(on && !get().sheet && way.shown() && !me.path.length && shelf < 0);
  }
  /** Seeds of light you walk through add up to a new closed flower, with something real inside. */
  function gather() {
    const c = way.gather(cam.position);
    if (c) catchSeeds(c);
  }
  function catchSeeds(c, from?: string) {
    seeds += c;
    navigator.vibrate?.(6);
    sound.seed(seeds);
    if (seeds >= SEEDS_FOR_FLOWER) {
      seeds -= SEEDS_FOR_FLOWER;
      const b = flora.sprout(cam.position);
      if (b) {
        living.burst(b.pos);
        say('Your seeds grew a closed flower nearby.', 'Go to it', () => toBud(b));
      }
    } else if (!toldSeeds || from) {
      say(from ?? `You caught a seed of light. ${SEEDS_FOR_FLOWER} of them grow a new flower.`);
      toldSeeds = true;
    }
    set({ seeds });
  }
  /** The label for the next stop: over it when you can see it, at the edge of the screen when you can't. */
  function marker(on) {
    const el: HTMLElement | null = kit.marker;
    if (!el) return;
    const s = nextStop();
    if (!on || !s) return void (el.style.opacity = '0');
    const W = kit.view.w,
      H = kit.view.h,
      half = el.offsetWidth / 2 || 60;
    v1.copy(way.label()).applyMatrix4(cam.matrixWorldInverse);
    const tan = Math.tan((cam.fov * Math.PI) / 360),
      deep = -v1.z,
      fx = v1.x / (Math.max(0.2, Math.abs(deep)) * tan * cam.aspect),
      fy = v1.y / (Math.max(0.2, Math.abs(deep)) * tan),
      off = deep < 0.2 || Math.abs(fx) > 0.96;
    const x = off ? (v1.x < 0 ? half + 12 : W - half - 12) : clamp((fx * 0.5 + 0.5) * W, half + 12, W - half - 12),
      y = off ? H * 0.4 : clamp((0.5 - fy * 0.5) * H, 150, H * 0.62);
    mk.x += (x - mk.x) * (Math.abs(x - mk.x) > W * 0.5 ? 1 : 0.35);
    mk.y += (y - mk.y) * 0.35;
    el.style.opacity = '1';
    el.style.transform = `translate(${(mk.x - half).toFixed(1)}px, ${mk.y.toFixed(1)}px)`;
    const side = off ? (v1.x < 0 ? 'left' : 'right') : 'on',
      far = `${Math.max(1, Math.round(way.left()))} m`;
    if (el.dataset.side !== side) el.dataset.side = side;
    const b = el.lastElementChild as HTMLElement;
    if (b.textContent !== far) b.textContent = far;
  }

  // ---- talking to you
  function hush() {
    clearTimeout(noteTimer);
    if (get().note) set({ note: null });
  }
  function say(text: string, button?: string, run?: () => void, stay = button ? 8000 : 5000) {
    clearTimeout(noteTimer);
    set({ note: { text, button, run } });
    noteTimer = setTimeout(hush, stay);
  }

  // ---- the round: a flower and ten places, bottom to top and back behind the water
  const shopStop = (i) => ({
    key: `shop${i}`,
    name: info.shops[i].info.name,
    at: () => spotFor(i),
    go: (how) => goTo(spotFor(i), null, how),
  });
  const STOPS = [
    { key: 'flower', name: 'A closed flower', at: () => nextBud()?.stand, go: () => findBud() },
    shopStop(6),
    shopStop(0),
    shopStop(1),
    shopStop(2),
    shopStop(3),
    { key: 'bridge', name: 'Glass bridge', at: bridgeSpot, go: (how) => goTo(bridgeSpot(), null, how) },
    shopStop(4),
    shopStop(5),
    { key: 'sky', name: 'Skylight', at: () => PAD, go: () => flyUp() },
    { key: 'cave', name: 'Cave behind the water', at: () => CAVE, go: (how) => goTo(CAVE, null, how) },
  ];
  const nextStop = () => STOPS.find((s) => !get().seen.includes(s.key)) ?? null;
  function pointOn() {
    const s = nextStop();
    set({ next: s && { key: s.key, name: s.name } });
  }
  function reach(key) {
    alone = 0;
    if (get().seen.includes(key)) return;
    const seen = [...get().seen, key];
    set({ seen });
    if (key.startsWith('shop')) {
      const i = +key.slice(4);
      trail.light(i);
      wheels.greet(i);
      kit.rooms.poke(i);
    }
    if (key === 'cave') flare(PLINTH[0], PLINTH[1], 1.2);
    sound.chime(seen.length);
    pointOn();
    if (seen.length === STOPS.length) return void later(1400, finale);
    if (!toldLamp && key.startsWith('shop')) {
      toldLamp = true;
      say('The lights came on because you walked in. Visit every stop and the whole jungle wakes up.');
    }
  }
  /** Glow-worms answer a touch: light runs out from it over the whole cave. */
  function flare(x, y, z) {
    const p = V(x, y, z);
    U.flare.value.set(p.x, p.y, p.z, 0);
  }
  const inCave = () => me.zone === 'ground' && me.x * Math.cos(FALL) + me.y * Math.sin(FALL) > 11.9;
  function goNext() {
    const s = nextStop();
    if (!s) return findBud();
    leaveSpot();
    s.go('walk');
  }
  /** The last stop is lit: fly out over the pool and watch the whole well wake up. */
  function finale() {
    if (!is('walk') && !is('sky')) return void later(1200, finale);
    leaveSpot();
    setNight(1);
    U.rise.value = 0;
    const a = Math.atan2(-cam.position.z, cam.position.x),
      l = [];
    for (let i = 1; i < 6; i++) {
      const t = a + i * 0.8;
      l.push(
        V(
          Math.cos(t) * 5.4,
          Math.sin(t) * 5.4,
          lerp(Math.max(3, cam.position.y), 3.4, i / 6) + Math.sin((i / 6) * Math.PI) * 5,
        ),
      );
    }
    const end = { ...START, x: -2.2, y: -4.6, face: heading(6.3, 10.7), pitch: 0.5 };
    clear(end);
    glide(
      end,
      () => {
        // the light climbs the well turn by turn while you look up
        rising = true;
        me.settle = { y: end.face, p: 0.8, t: 6 };
        later(calm ? 0 : 3000, () => {
          living.birds();
          dirv.set(0, 0, -1).applyQuaternion(cam.quaternion);
          living.burst(cam.position.clone().addScaledVector(dirv, 4.2));
        });
        later(calm ? 500 : 7500, () =>
          say('You lit every stop.', 'See your three finds', () => set({ sheet: 'finale' }), 30000),
        );
      },
      l,
      8,
    );
    if (fly) fly.watch = V(0, 0, 13);
  }
  /** Three things worth a look after a full round: the biggest drop, the fastest riser, the most bought. */
  function finds() {
    const picked = [];
    const add = (why, l, by) => {
      const d = l.filter((x) => !picked.some((p) => p.d === x)).sort((x, y) => by(y) - by(x))[0];
      if (d) picked.push({ d, why });
    };
    add('Biggest price drop', drops, (d) => 1 - d.price / d.usual);
    add(
      'Fastest riser',
      STOCK.filter((d) => d.tag === 'trending'),
      (d) => d.surge * Math.min(d.day, 30),
    );
    add('Most bought', STOCK, (d) => d.day);
    return picked;
  }

  // ---- walking
  const arrived = (n) => {
    const go = me.then;
    me.then = null;
    if (n.mode) mode(n.mode);
    go?.();
  };
  function whereAmI() {
    const r = Math.hypot(me.x, me.y),
      at = info.shops.findIndex(
        (s) => Math.abs(s.z - me.z) < 0.7 && Math.abs(angTo(Math.atan2(me.y, me.x), s.a)) < 0.27 && r > RO - 0.15,
      );
    if (at !== shopIn) {
      shopIn = at;
      if (at >= 0 && !me.path.length && !toldShop) {
        toldShop = true;
        say('Swipe the table to turn it, and tap a product to pick it up.');
      }
    }
    const front = info.shops.findIndex(
        (s) => Math.abs(s.z - me.z) < 0.7 && Math.hypot(me.x - Math.cos(s.a) * RO, me.y - Math.sin(s.a) * RO) < 1.5,
      ),
      a = front >= 0 ? info.shops[front].a : 0;
    me.at = at >= 0 ? at : front;
    me.near = front >= 0 && Math.cos(angTo(me.yaw, heading(Math.cos(a), Math.sin(a)))) > 0.75;
    if (at >= 0) reach(`shop${at}`);
    else if (me.near) reach(`shop${front}`);
    if (me.zone === 'bridge' && !me.path.length) reach('bridge');
    const deep = me.x * Math.cos(FALL) + me.y * Math.sin(FALL);
    if (
      me.zone === 'ground' &&
      deep > 12.3 &&
      Math.abs(-me.x * Math.sin(FALL) + me.y * Math.cos(FALL)) < 3 &&
      !get().seen.includes('cave')
    ) {
      say(
        shop.hero.usual
          ? 'The lamp in here marks the biggest price drop today.'
          : 'The lamp in here marks what sells most today.',
      );
      reach('cave');
    }
  }

  // ---- going somewhere
  /** Every shop is met from its own side of the opening. */
  const SIDE = [-0.62, 0.55, -0.3, 0.68, -0.5, 0.3, 0.42];
  const spotFor = (i) => {
    const s = info.shops[i],
      c = Math.cos(s.a),
      q = Math.sin(s.a),
      r = RO - (cam.aspect < 0.62 ? 0.8 : 0.3),
      x = c * r + q * SIDE[i],
      y = q * r - c * SIDE[i];
    return {
      x,
      y,
      z: s.z,
      u: s.u,
      zone: i === 6 ? 'ground' : 'ramp',
      face: heading(c * (RO + 1.9) - x, q * (RO + 1.9) - y),
      pitch: cam.aspect < 0.8 ? -0.2 : -0.06,
      shop: true,
    };
  };
  function bridgeSpot() {
    const a = P(RI, BRIDGE[0], 0),
      b = P(RI, BRIDGE[1], 0),
      x = (a.x + b.x) / 2,
      y = -(a.z + b.z) / 2;
    return {
      x,
      y,
      z: (h(BRIDGE[0]) + h(BRIDGE[1])) / 2,
      u: (BRIDGE[0] + BRIDGE[1]) / 2,
      zone: 'bridge',
      face: heading(4.1 - x, 6.1 - y),
      pitch: -0.12,
    };
  }
  /** A point on the glass bridge, 0 at its lower end and 1 at its upper one. */
  const onBridge = (f) => {
    const a = P(RI + 0.1, BRIDGE[0], h(BRIDGE[0])),
      b = P(RI + 0.1, BRIDGE[1], h(BRIDGE[1]));
    return {
      x: lerp(a.x, b.x, f),
      y: -lerp(a.z, b.z, f),
      z: lerp(a.y, b.y, f),
      u: lerp(BRIDGE[0], BRIDGE[1], f),
      zone: 'bridge',
    };
  };
  const mouth = (end) => ({
    x: Math.cos(th(BRIDGE[end])) * (RI + 1.3),
    y: Math.sin(th(BRIDGE[end])) * (RI + 1.3),
    z: h(BRIDGE[end]),
    u: BRIDGE[end],
    zone: 'ramp',
  });
  /** The way to a spot on foot, over the bridge where that is where you are or are going. */
  function wayTo(s) {
    const way = [];
    let from = me;
    if (me.zone === 'bridge') {
      if (s.zone === 'bridge') return [{ ...s }];
      const end = s.zone !== 'ground' && s.u > (BRIDGE[0] + BRIDGE[1]) / 2 ? 1 : 0;
      from = mouth(end);
      way.push(onBridge(end ? 0.97 : 0.03), from);
    }
    if (s.zone !== 'bridge') return [...way, ...route(from, s, 11.7)];
    const end = from.zone !== 'ground' && from.u > (BRIDGE[0] + BRIDGE[1]) / 2 ? 1 : 0;
    return [...way, ...route(from, mouth(end), 11.7), onBridge(end ? 0.97 : 0.03), { ...s }];
  }
  const pathLen = (p) => {
    let l = 0,
      a = me;
    for (const q of p) {
      l += Math.hypot(q.x - a.x, q.y - a.y);
      a = q;
    }
    return l;
  };
  /** Walks when it is near, flies through the well on a leaf when it is far. */
  function goTo(s, then?, how?: string) {
    set({ sheet: null });
    if (is('walk') && how !== 'fly') {
      const p = wayTo(s);
      if (pathLen(p) < (how === 'walk' ? 36 : 24)) {
        me.path = p;
        me.then = then || null;
        me.settle = null;
        return;
      }
    }
    glide(s, then);
  }
  function glide(s, then?, via?, seconds?: number) {
    const a = cam.position.clone(),
      b = V(s.x, s.y, s.z + EYE),
      ta = Math.atan2(-a.z, a.x),
      tb = Math.atan2(s.y, s.x),
      d = angTo(ta, tb),
      out = (t, r, z) => V(Math.cos(t) * r, Math.sin(t) * r, z),
      l = [a];
    if (via) l.push(...via);
    else {
      if (Math.hypot(a.x, a.z) > 9 && a.y > 2.4) l.push(out(ta, 9.1, a.y + 0.55));
      // now and then the way leads right through the waterfall
      const wet = flights++ % 3 === 0 && Math.abs(angTo(tb, FALL)) > 0.5 && Math.abs(angTo(ta, FALL)) > 0.5;
      if (wet) {
        const w = angTo(ta, FALL) > 0 ? 0.42 : -0.42,
          z = Math.max(3.4, (a.y + b.y) / 2);
        l.push(out(FALL - w, 7.0, z + 0.9), out(FALL, FR, z + 0.6), out(FALL + w, 6.4, z + 0.5));
        l.push(out(lerp(FALL + w, FALL + w + angTo(FALL + w, tb), 0.5), 3.2, lerp(z, b.y, 0.6) + 0.5));
      } else
        l.push(
          out(ta + d * 0.22, 4.6, lerp(a.y, b.y, 0.25) + 0.7),
          out(ta + d / 2, 2.4, (a.y + b.y) / 2 + 0.6),
          out(ta + d * 0.8, 5, lerp(a.y, b.y, 0.8) + 0.7),
        );
      // under the edge of the ramp and in through the falling water
      if (s.face === CAVE.face && s.zone === 'ground') l.push(out(FALL - 0.2, 6.6, 2.5), out(FALL, 9.4, 1.75));
      if (s.zone === 'ramp') l.push(out(tb, 9.1, b.y + 0.55));
    }
    l.push(b);
    me.path = [];
    walk.halt();
    const c = curve(l);
    if (calm) return land(s, then);
    fly = { c, t: 0, T: seconds ?? clamp(c.getLength() / 7.5, 2.2, via ? 8 : 5.5), s, then };
    trail.leaf.visible = true;
    trail.leaf.scale.setScalar(0.01);
    hush();
    mode('fly');
  }
  function land(s, then?) {
    Object.assign(me, {
      x: s.x,
      y: s.y,
      z: s.z,
      u: s.u,
      zone: s.zone,
      path: [],
      yaw: s.face,
      pitch: s.pitch ?? 0,
      peek: 0,
      peekUp: 0,
    });
    walk.halt();
    fly = null;
    kit.lure.visible = false;
    trail.leaf.visible = false;
    mode(s.mode || 'walk');
    if (s.mode === 'sky') reach('sky');
    then?.();
  }
  function flyStep(dt) {
    fly.t += dt;
    const k = Math.min(1, fly.t / fly.T),
      e = k * k * k * (k * (k * 6 - 15) + 10);
    fly.c.getPointAt(e, v1);
    fly.c.getPointAt(Math.min(1, e + 0.06), v2);
    cam.position.copy(v1);
    const dx = v2.x - v1.x,
      dy = v2.y - v1.y,
      dz = v2.z - v1.z,
      l = Math.hypot(dx, dz);
    let y = l > 0.05 ? Math.atan2(dx, dz) : fly.s.face,
      p = clamp(Math.atan2(dy, l + 1.4) * 0.7, -0.75, 0.6);
    if (fly.watch) {
      v2.copy(fly.watch).sub(v1);
      y = Math.atan2(v2.x, v2.z);
      p = Math.atan2(v2.y, Math.hypot(v2.x, v2.z));
    }
    const w = sm(0.72, 0.98, k),
      q = 1 - Math.exp(-dt * 4.5);
    me.yaw += angTo(me.yaw, y + angTo(y, fly.s.face) * w) * (k > 0.97 ? 0.3 : q);
    me.pitch += (lerp(p, fly.s.pitch ?? 0, w) - me.pitch) * q;
    if (kit.lure.visible) {
      const a = kit.lure.geometry.attributes.at;
      fly.c.getPointAt(Math.min(1, e + 0.05 + 0.03 * (1 - k)), v2);
      for (let i = 0; i < 2; i++)
        a.setXYZ(
          i,
          v2.x + Math.sin(fly.t * 3 + i) * 0.12,
          v2.y - 0.25 + Math.sin(fly.t * 5 + i * 2) * 0.1,
          v2.z + Math.cos(fly.t * 2.3 + i) * 0.12,
        );
      a.needsUpdate = true;
    }
    const bank = clamp(angTo(me.yaw, y), -0.6, 0.6) * -0.12 * (1 - w),
      leaf = trail.leaf,
      // it slips back under you when you look down, so it never covers the view
      ahead = 0.5 - Math.max(0, -me.pitch - 0.1) * 1.5;
    leaf.scale.setScalar(Math.min(sm(0, 0.12, k), 1 - sm(0.9, 1, k)) + 0.001);
    leaf.position.set(
      v1.x + Math.sin(me.yaw) * ahead,
      v1.y - 1.08 + Math.sin(fly.t * 1.7) * 0.03,
      v1.z + Math.cos(me.yaw) * ahead,
    );
    leaf.rotation.set(Math.sin(fly.t * 1.1) * 0.03, me.yaw + 2.4, bank * 1.4 + Math.cos(fly.t * 0.9) * 0.03);
    cam.rotation.set(me.pitch, me.yaw + Math.PI, bank);
    if (k >= 1) land(fly.s, fly.then);
  }
  function flyUp() {
    const a = Math.atan2(-cam.position.z, cam.position.x),
      l = [];
    for (let i = 1; i < 6; i++) {
      const t = a + i * 0.75;
      l.push(V(Math.cos(t) * 5.2, Math.sin(t) * 5.2, lerp(cam.position.y, TOP.z, i / 6) + 0.5));
    }
    glide(TOP, () => say('All seven turns, from the top.'), l, 6.5);
  }
  function glideDown() {
    const a = Math.atan2(TOP.y, TOP.x),
      l = [];
    for (let i = 1; i < 9; i++) {
      const t = a - i * 0.62,
        k = i / 9,
        r = lerp(5, 6.5, k);
      l.push(V(Math.cos(t) * r, Math.sin(t) * r, lerp(TOP.z, 2.6, k ** 0.85)));
    }
    glide({ ...START, x: -1.2, y: -8.2, face: heading(3.8, 13), pitch: 0.3 }, null, l, 8.5);
    if (fly) fly.watch = V(4.1, 6.1, 4);
  }
  function leaveSpot() {
    if (me.seat) {
      me.seat.who = null;
      me.seat = null;
    }
    if (is('sit')) {
      mode('walk');
      me.v = 0;
      step(me, Math.sin(me.yaw) * 0.7, -Math.cos(me.yaw) * 0.7);
    }
  }

  // ---- the first seconds: over the pool, up the falling water, back down to where you start
  const opening = curve([
    V(-0.5, 0.4, 0.75),
    V(-1.2, -1.2, 0.9),
    V(-1.8, -4.4, 1.3),
    V(-1.4, -8.6, 1.7),
    V(START.x, START.y, EYE),
  ]);
  function introStep(dt) {
    intro += dt;
    const k = Math.min(1, intro / INTRO),
      a = sm(0.12, 0.5, k),
      b = sm(0.56, 0.98, k);
    opening.getPointAt(sm(0, 1, k), cam.position);
    me.yaw = lerp(lerp(heading(3, 4.6), heading(2.6, 5), a), START.face, b);
    me.pitch = lerp(lerp(0.05, 1.12, a), START.pitch, b);
    cam.rotation.set(me.pitch, me.yaw + Math.PI, 0);
    if (k >= 1) endIntro();
  }
  function endIntro() {
    if (!is('intro')) return;
    land(START);
    pointOn();
    const cheaper = flora.garden.find((g) => g.cheaper);
    if (cheaper) return toGarden(cheaper);
    if (visit.n === 0)
      return say(
        get().easy
          ? 'Tap anything you like, or the big button, and you are taken there.'
          : 'Follow the lit path, or walk wherever you like.',
      );
    const news = {
      rain: 'It is raining in the jungle today.',
      mist: 'The mist is low today.',
      gold: 'The late sun is in the well today.',
      clear: living.want.night ? 'The plants give off light tonight.' : 'New flowers have budded since you left.',
    };
    say(news[weather], 'Find a flower', findBud);
  }

  // ---- picking things up
  const near = (it) => cam.position.distanceTo(it.pos) < 4.6;
  function toItem(it) {
    const go = () => pickUp(it);
    wheels.show(it);
    if (near(it) && is('walk')) return go();
    goTo(it.cave ? CAVE_ITEM : (it.spot ?? spotFor(it.shop)), go);
  }
  const itemOf = (id) => shop.items.find((t) => t.d.id === id && t.shop >= 0) ?? shop.items.find((t) => t.d.id === id);
  function pickUp(it) {
    if (held) return;
    const d = it.d,
      map = new THREE.Texture(),
      m = new THREE.Mesh(shop.plane(it.w, it.h, it.cell), shop.quadMat(it.mt.uniforms.map.value, 0)),
      g = new THREE.Group();
    m.position.y = -it.h / 2;
    m.material.depthTest = false;
    m.material.uniforms.expo = { value: 1.05 };
    m.renderOrder = 30;
    g.add(m);
    g.position.copy(it.pos);
    g.rotation.y = it.face;
    kit.hand.add(g);
    held = { it, g, m, t: 0, turn: 0 };
    it.spin.visible = false;
    me.path = [];
    new THREE.TextureLoader()
      .loadAsync(d.pic)
      .then((t) => {
        if (held?.m !== m) return t.dispose();
        t.colorSpace = THREE.NoColorSpace;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        t.needsUpdate = true;
        m.material.uniforms.map.value = t;
        m.geometry = shop.plane(it.w, it.h, [0, 0, 1, 1]);
      })
      .catch(() => map.dispose());
    set({ held: { id: d.id, flower: it.bud?.kind }, mode: 'held' });
    if (d.tag === 'drop' && !get().found.includes(d.id)) {
      const found = [...get().found, d.id];
      set({ found });
      if (!it.bud)
        say(
          found.length === drops.length
            ? `You found all ${drops.length} real price drops today.`
            : `Real price drop found: ${found.length} of ${drops.length} today.`,
        );
    }
  }
  function letGo(where) {
    held.out = where;
    held.t = 0;
    held.from = held.g.position.clone();
    held.s0 = held.g.scale.x;
    set({ mode: 'walk', held: null });
    if (held.it.bud) afterFlower(held.it.bud);
  }
  const putBack = () => held && !held.out && letGo('shelf');
  function saveCart() {
    keep('shopli-mall-cart', { cart: get().cart, budget: get().budget, region: kit.region });
  }
  function takeOut(id) {
    set({ cart: get().cart.filter((x) => x !== id) });
    saveCart();
  }
  function addHeld() {
    if (!held || held.out) return;
    const id = held.it.d.id,
      bud = held.it.bud;
    if (get().cart.includes(id)) {
      takeOut(id);
      return putBack();
    }
    set({ cart: [...get().cart, id] });
    saveCart();
    navigator.vibrate?.(12);
    letGo('basket');
    if (twin) return;
    twin = true;
    const w = flora.twin(get().cart, cam.position);
    if (w)
      later(
        bud ? 5200 : 1500,
        () => is('walk') && say('Something just budded nearby to go with your basket.', 'Show me', () => toBud(w)),
      );
  }
  function heldStep(dt) {
    if (!is('bloom')) {
      const want = is('held') ? (held?.it.bud ? 0.42 : 0.3) : is('gift') ? 0.6 : 1;
      U.expo.value += (want - U.expo.value) * (1 - Math.exp(-dt * 6));
    }
    if (!held) return;
    const q = held,
      it = q.it;
    q.t += dt;
    dirv.set(0, 0, -1).applyQuaternion(cam.quaternion);
    upv.set(0, 1, 0).applyQuaternion(cam.quaternion);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    const tan = Math.tan((cam.fov * Math.PI) / 360),
      tall = cam.aspect < 0.9,
      size = Math.min(tan * cam.aspect * (tall ? 1.3 : 0.62), tan * (tall ? 0.8 : 0.95)),
      s = size / Math.max(it.w, it.h),
      k = Math.min(1, q.t / (calm ? 0.01 : 0.55)),
      e = 1 - (1 - k) ** 3;
    v1.copy(cam.position).add(dirv);
    if (q.out === 'basket') v1.addScaledVector(upv, -tan * 1.05).addScaledVector(right, tan * cam.aspect * 0.7);
    else if (q.out === 'shelf') v1.copy(it.pos);
    else v1.addScaledVector(upv, tan * (tall ? 0.46 : 0.28));
    q.g.position.lerpVectors(q.out ? q.from : it.pos, v1, e);
    q.g.scale.setScalar(q.out ? lerp(q.s0, q.out === 'shelf' ? (it.size ?? 1) : 0.12, e) : lerp(it.size ?? 1, s, e));
    q.turn *= Math.exp(-dt * 1.4);
    q.g.rotation.order = 'YXZ';
    q.g.rotation.set(
      cam.rotation.x * (q.out === 'shelf' ? 1 - e : 1),
      cam.rotation.y + clamp(q.turn, -0.9, 0.9) + (calm ? 0 : Math.sin(q.t * 0.9) * 0.16),
      0,
    );
    if (q.out && k >= 1) {
      kit.hand.remove(q.g);
      q.m.geometry.dispose();
      q.m.material.dispose();
      it.spin.visible = true;
      held = null;
    }
  }

  // ---- closed flowers: walk up, watch it open, see what was inside
  const count = () => {
    const garden = {};
    for (const g of visit.garden) garden[g.k] = (garden[g.k] ?? 0) + 1;
    set({ garden });
  };
  const kinds = () => new Set(visit.garden.map((g) => g.k)).size;
  const reachable = (b) => cam.position.distanceTo(b.pos) < 3.2 && is('walk');
  function toBud(b) {
    if (b.open >= 1)
      return b.d ? goTo(b.stand, () => showInside(b)) : say('The ghost orchid is open. Its fireflies are with you.');
    goTo(b.stand, () => {
      const why = flora.why(b);
      if (why === 'night')
        return say('This one opens only after dark.', 'Bring the night', () => setNight(1, () => openBud(b)));
      if (why === 'rain')
        return say('This one opens only in the rain.', 'Let it rain', () => {
          setRain(1);
          later(2600, () => reachable(b) && openBud(b));
        });
      openBud(b);
    });
  }
  function openBud(b) {
    if (bloom || b.open >= 1) return;
    me.path = [];
    me.settle = null;
    hush();
    Object.assign(b, { opening: true, t: 0, T: calm ? 0.3 : 3.1, hot: true });
    bloom = { b, t: 0 };
    mode('bloom');
    navigator.vibrate?.([8, 60, 8, 50, 12]);
    sound.flower(ORDER.indexOf(b.kind));
  }
  function bloomStep(dt) {
    U.expo.value += (0.6 - U.expo.value) * (1 - Math.exp(-dt * 3));
    const q = bloom,
      b = q.b;
    q.t += dt;
    v1.copy(b.pos).sub(cam.position);
    const p = Math.atan2(v1.y, Math.hypot(v1.x, v1.z)) - (cam.aspect < 0.9 ? 0.16 : 0.05);
    me.yaw += angTo(me.yaw, Math.atan2(v1.x, v1.z)) * (1 - Math.exp(-dt * 4));
    me.pitch += (p - me.pitch) * (1 - Math.exp(-dt * 4));
    cam.rotation.set(me.pitch, me.yaw + Math.PI, 0);
    if (q.t <= b.T * 0.78) return;
    bloom = null;
    remember(b);
    if (b.d) {
      if (!calm && Math.random() < 0.4) living.burst(b.pos);
      showInside(b);
    } else {
      living.burst(b.pos);
      follow = true;
      visit.gifts++;
      mode('gift');
    }
  }
  function remember(b) {
    reach('flower');
    const first = !visit.garden.some((g) => g.k === b.kind),
      rec = { k: b.kind, id: b.d?.id, p: b.d?.price, on: new Date().toISOString().slice(0, 10) };
    visit.garden = [...visit.garden, rec].slice(-60);
    keep('shopli-mall-visit', { ...visit, n: visit.n + 1 });
    lastFound = { b, first };
    flora.plant(rec, false);
    count();
  }
  /** What the flower held, brought forward out of the petals. */
  function showInside(b) {
    const cell = shop.cells[b.d.kind],
      wide = cell[4],
      S = 0.34;
    b.hot = true;
    mode('walk');
    pickUp({
      d: b.d,
      w: wide > 1 ? S : S * wide,
      h: wide > 1 ? S / wide : S,
      cell,
      mt: { uniforms: { map: { value: shop.atlas } } },
      spin: { visible: true },
      pos: b.pos.clone().addScaledVector(b.ax, 0.1),
      face: Math.atan2(b.ax.x, b.ax.z),
      bud: b,
    });
  }
  function afterFlower(b) {
    later(700, () => {
      b.hot = false;
    });
    if (lastFound?.b !== b) return;
    const { first } = lastFound,
      n = kinds(),
      name = KINDS[b.kind].name;
    lastFound = null;
    if (first && n === ORDER.length) say('You have found all eight kinds. They all grow by the pool now.');
    else
      say(
        first
          ? `New kind: ${name}, ${n} of ${ORDER.length}. It grows by the pool from now on.`
          : `Another ${name.toLowerCase()} for your pool.`,
      );
  }
  function toGarden(g) {
    const d = byId.get(g.rec.id),
      { name } = KINDS[g.kind];
    if (!d) return say(g.rec.id ? `${name}. What it held is not in the mall today.` : `${name}, found ${g.rec.on}.`);
    say(
      g.cheaper
        ? `Good news: ${money(g.cheaper)} off the ${low(d.name)} since you found it.`
        : `${name}. It held the ${low(d.name)}, ${money(g.rec.p)} when you found it and ${money(d.price)} now.`,
      'Look at it again',
      () => showInside({ ...g, d }),
    );
  }
  let aim = null;
  /** The closed flower to go to: the nearest one, a floor up or down counting as a long way. It stays the same one. */
  function nextBud() {
    const far = (b) => Math.hypot(b.pos.x - me.x, b.pos.z + me.y) + Math.abs(b.stand.z - me.z) * 6,
      can = (b) => !b.open && !flora.why(b),
      best = flora.buds.filter(can).sort((a, b) => far(a) - far(b))[0];
    if (!aim || !can(aim) || far(aim) > far(best) * 2 + 4) aim = best;
    return aim;
  }
  function findBud() {
    const b = nextBud();
    if (!b) reach('flower');
    if (!b) return say('Every flower that can open now is open. Try the night, or the rain.');
    leaveSpot();
    goTo(b.stand, () => openBud(b), pathLen(wayTo(b.stand)) < 20 ? 'walk' : 'fly');
  }
  function closeGift() {
    mode('walk');
    const b = flora.buds.find((x) => x.kind === 'ghost');
    if (b) afterFlower(b);
  }
  function setNight(v: number, then?) {
    living.want.night = v;
    if (v) living.want.gold = 0;
    set({ night: !!v });
    if (calm) living.set();
    if (then) later(calm ? 300 : 3200, () => is('walk') && then());
  }
  function setRain(v) {
    living.want.wet = v;
    living.want.haze = v ? 0.35 : 0;
    if (v) living.want.gold = 0;
    set({ rain: !!v });
    if (calm) living.set();
  }

  // ---- now and then, at no fixed time, something happens
  function moment() {
    nextAt = 50 + Math.random() * 80;
    happened++;
    const b = nextBud(),
      k = Math.random();
    if (b && (happened === 1 || k < 0.5) && !living.leading) {
      const p = wayTo(b.stand).map((q) =>
        V(q.x, q.y, (q.zone === 'ramp' ? h(clamp(q.u, 0, WALK_TOP)) : (q.z ?? 0)) + 1.7),
      );
      p.push(b.pos.clone());
      dirv.set(0, 0, -1).applyQuaternion(cam.quaternion);
      living.lead(cam.position.clone().addScaledVector(dirv, 2.4), p);
      return say('These butterflies know where a closed flower is.', 'Follow them', () =>
        goTo(b.stand, () => openBud(b), 'walk'),
      );
    }
    if (k < 0.75) return living.birds();
    setRain(living.want.wet ? 0 : 1);
    if (!living.want.wet) return say('The rain has stopped.');
    say(
      flora.buds.some((x) => x.kind === 'rainbell' && !x.open)
        ? 'It started to rain. Rainbells can open now.'
        : 'It started to rain.',
    );
  }
  /** Shoppers want what really sells, and trending things more than their share. */
  function wantedIn(i) {
    const l = goodsOf(info.shops[i].info),
      weight = (d) => d.day * (d.tag === 'trending' ? 2 : 1) + 1;
    let r = Math.random() * l.reduce((n, d) => n + weight(d), 0);
    return l.find((d) => (r -= weight(d)) < 0) ?? l[0];
  }
  function meet(w) {
    crowd.greet(w, me);
    const d =
        w.item ||
        (drops.length && Math.random() < 0.4
          ? drops[Math.floor(Math.random() * drops.length)]
          : wantedIn(Math.floor(Math.random() * 7))),
      line =
        d.tag === 'drop'
          ? `“The ${low(d.name)} is ${money(d.usual - d.price)} under its usual price today.”`
          : d.tag === 'trending'
            ? `“Everyone wants the ${low(d.name)}. It sells ${d.surge} times its usual.”`
            : `“I came for the ${low(d.name)}. About ${d.day} sell a day.”`;
    say(line, 'Take me there', () => toItem(itemOf(d.id)));
  }

  // ---- quick ways round
  function followLight() {
    const d = drops.find((x) => !get().found.includes(x.id));
    if (!d)
      return say(drops.length ? 'You have found every real price drop today.' : 'No price is under its usual today.');
    const it = shop.items.find((t) => t.d === d && (d === shop.hero ? t.cave : true));
    goTo(
      it.cave ? CAVE_ITEM : spotFor(it.shop),
      () => {
        it.lure = 3;
        later(900, () => is('walk') && !me.path.length && pickUp(it));
      },
      'fly',
    );
    kit.lure.visible = !!fly;
  }
  function sitDown() {
    const s = crowd?.spots.find((q) => q.kind === 'sit' && !q.who);
    if (!s) return say('Every bench is taken right now.');
    s.who = me;
    me.seat = s;
    goTo({ ...s, face: heading(3 - s.x, 4.5 - s.y), pitch: 0.16, mode: 'sit' }, null, 'fly');
  }
  const PLACES = [
    { key: 'bud', name: 'Find a closed flower', what: 'something real is inside', go: findBud },
    { key: 'light', name: 'Follow the light', what: 'to a real price drop', go: followLight },
    { key: 'sky', name: 'Up to the skylight', what: 'and glide back down', go: flyUp },
    {
      key: 'cave',
      name: 'The cave behind the water',
      what: 'glow-worms and one lamp',
      go: () => goTo(CAVE, null, 'fly'),
    },
    {
      key: 'bridge',
      name: 'Stand on the glass bridge',
      what: 'above the pool',
      go: () => goTo(bridgeSpot(), null, 'fly'),
    },
    { key: 'sit', name: 'Sit by the pool', what: 'and watch people', go: sitDown },
  ];
  const shopsList = () =>
    [6, 0, 1, 2, 3, 4, 5].map((i) => ({
      i,
      key: `shop${i}`,
      name: info.shops[i].info.name,
      what: info.shops[i].info.what,
      goods: goodsOf(info.shops[i].info),
    }));

  // ---- a tap goes to what you tapped
  function tap(x, y, W, H) {
    if (get().sheet) return set({ sheet: null });
    if (is('intro')) return endIntro();
    if (is('held')) return putBack();
    if (!is('walk')) return;
    // the label of the next stop
    if (kit.marker?.style.opacity === '1' && Math.abs(x - mk.x) < 100 && y > mk.y - 14 && y < mk.y + 50)
      return goNext();
    ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), cam);
    ray.far = 60;
    const wall = ray.intersectObjects(solid, false)[0],
      D = wall ? wall.distance : 60,
      along = (p) => ray.ray.direction.dot(box.copy(p).sub(ray.ray.origin));
    let flower = null,
      fd = Math.min(D + 0.8, 17);
    for (const b of [...flora.buds, ...flora.garden]) {
      const t = along(b.pos),
        R = (b.garden ? 0.16 : 0.24) + t * 0.018;
      if (t > 0 && t < fd && ray.ray.distanceSqToPoint(b.pos) < R * R) {
        flower = b;
        fd = t;
      }
    }
    if (flower) return flower.garden ? toGarden(flower) : toBud(flower);
    const it = ray.intersectObjects(
      shop.items.map((i) => i.hit),
      false,
    )[0];
    if (it && it.distance < Math.min(D + 0.5, 14)) return toItem(it.object.userData.item);
    let who = null,
      wd = Math.min(D, 16);
    for (const w of crowd?.list ?? []) {
      if (!w.p.mesh.visible) continue;
      v1.set(w.x, w.z + 1, -w.y);
      const t = along(v1);
      if (t > 0 && t < wd && ray.ray.distanceSqToPoint(v1) < 0.16) {
        who = w;
        wd = t;
      }
    }
    if (who) return meet(who);
    const ringed = ray.intersectObjects(fronts.hits, false)[0];
    if (ringed && ringed.distance < Math.min(D + 0.5, 16)) return toItem(fronts.showing(ringed.object.userData.shop));
    const hang = ray.intersectObjects(kit.rooms.hits, false)[0];
    if (hang && hang.distance < 7) {
      kit.rooms.poke(hang.object.userData.shop);
      navigator.vibrate?.(8);
      return sound.chime(1 + Math.floor(Math.random() * 7));
    }
    if (wall && inCave() && wall.distance < 7) {
      flare(wall.point.x, -wall.point.z, wall.point.y);
      return sound.flower(Math.floor(Math.random() * 8));
    }
    if (touch(D)) return;
    const seat =
      wall && BENCH.some(([a, b]) => Math.hypot(wall.point.x - a, -wall.point.z - b) < 0.9 && wall.point.y < 0.7);
    if (seat && wall.distance < 14) return sitDown();
    if (wall) toPlace(wall.point);
  }
  /** Things that answer a touch where they are: lanterns, leaves, the water, and the vines in the wall. */
  function touch(D) {
    const answer = (p, n) => {
      U.touch.value.set(p.x, p.y, p.z, 0);
      navigator.vibrate?.(8);
      sound.chime(n);
      return true;
    };
    const lamp = trail.lanterns.findIndex((p) => {
      const t = ray.ray.direction.dot(box.copy(p).sub(ray.ray.origin));
      return t > 0 && t < Math.min(D + 0.5, 12) && ray.ray.distanceSqToPoint(p) < 0.05 + t * 0.004;
    });
    if (lamp >= 0) {
      trail.ring(lamp);
      return answer(trail.lanterns[lamp], lamp);
    }
    ray.far = Math.min(D, 9);
    const leaf = ray.intersectObjects(plants, false)[0];
    if (leaf) {
      living.burst(leaf.point);
      // now and then something falls out of the leaves
      if (shaken.every((p) => p.distanceTo(leaf.point) > 1.6)) {
        shaken.push(leaf.point.clone());
        if (shaken.length % 2) catchSeeds(3, 'Three seeds of light fell out of the leaves.');
      }
      return answer(leaf.point, shaken.length);
    }
    const water = ray.intersectObject(air.pool, false)[0];
    if (water) return answer(water.point, 3);
    const p = ray.intersectObjects(solid, false)[0]?.point,
      r = p && Math.hypot(p.x, p.z);
    if (!p || Math.abs(r - RO) > 0.12 || p.y < 0.4) return false;
    const at = Math.atan2(-p.z, p.x);
    if (info.shops.some((s) => Math.abs(p.y - s.z - 1.4) < 1.7 && Math.abs(angTo(at, s.a)) < 0.25)) return false;
    return answer(p, Math.floor(Math.random() * 7));
  }
  const shaken = [];
  function toPlace(p) {
    const x = p.x,
      y = -p.z,
      z = p.y,
      r = Math.hypot(x, y),
      a = Math.atan2(y, x),
      s = info.shops.findIndex((q) => z > q.z - 0.3 && z < q.z + 3.4 && r > RO - 0.6 && Math.abs(angTo(a, q.a)) < 0.27);
    if (s >= 0) return shopIn === s ? undefined : goTo(spotFor(s));
    if (x * Math.cos(FALL) + y * Math.sin(FALL) > 11.4 && z < 3.4 && Math.abs(angTo(a, FALL)) < 0.3) return goTo(CAVE);
    if (z < 0.8 && r < RO + 0.5) {
      const q = step({ zone: 'ground', x, y, u: 0.5, z: 0 }, 0, 0);
      clear(q);
      return goTo({ ...q, zone: 'ground' });
    }
    let best = null,
      off = 1.3;
    for (let k = 0; k < 3; k++) {
      const u = uAt(x, y, k + 0.5),
        dz = Math.abs(h(Math.max(0, u)) - z + (r < RI + 0.6 ? 0.8 : 0));
      if (u > 0 && u < WALK_TOP && dz < off) {
        off = dz;
        best = u;
      }
    }
    if (best !== null) {
      const R = clamp(r, RI + 1, RO - 0.6);
      return goTo({ x: R * Math.cos(th(best)), y: R * Math.sin(th(best)), z: h(best), u: best, zone: 'ramp' });
    }
    if (z > h(WALK_TOP)) say('You can fly up there from Places.', 'Fly up', flyUp);
  }
  function drag(dx, dy, W) {
    if (is('held')) {
      if (held) held.turn += dx * 0.012;
      return;
    }
    if (is('fly') || is('intro')) return;
    walk.drag(dx, dy, W, (cam.fov / 80) ** 0.6);
  }

  // ---- the ghost orchid's fireflies stay with you until you leave
  const FF = 16,
    flies = air.puff(FF, () => [0, -50, 0, 1], [1, 0.82, 0.32], 0.075, 0.95, -1, 9),
    fly0 = Array.from({ length: FF }, () => [0, 0, 0, Math.random()]);
  flies.visible = false;
  function fliesStep() {
    const t = U.time.value,
      a = flies.geometry.attributes.at,
      c = cam.position;
    if (!flies.visible) {
      flies.visible = true;
      for (const p of fly0) [p[0], p[1], p[2]] = [c.x, c.y, c.z];
    }
    fly0.forEach((p, i) => {
      const f = t * (0.35 + p[3] * 0.4) + i * 2.1,
        R = 1.1 + (i % 4) * 0.35;
      p[0] += (c.x + Math.sin(me.yaw) * 1.9 + Math.cos(f) * R - p[0]) * 0.03;
      p[1] += (c.y - 0.2 + Math.sin(f * 1.7 + i) * 0.6 - p[1]) * 0.03;
      p[2] += (c.z + Math.cos(me.yaw) * 1.9 + Math.sin(f * 1.2) * R - p[2]) * 0.03;
      a.setXYZW(i, p[0], p[1], p[2], 0.55 + 0.6 * Math.max(0, Math.sin(t * 2 + i * 1.7)));
    });
    a.needsUpdate = true;
  }

  // ---- one frame of you
  function frame(dt) {
    U.time.value += calm ? dt * 0.35 : dt;
    const m = get().mode;
    if (m === 'intro') introStep(dt);
    else if (m === 'fly') flyStep(dt);
    else if (m !== 'load') {
      if (m === 'walk') {
        walk.walkStep(dt, arrived);
        whereAmI();
        if (!held && !get().sheet && !me.path.length && (nextAt -= dt) < 0) moment();
      }
      if (m === 'sky' || m === 'sit') walk.lookStep(dt);
      const bob = calm ? 0 : Math.sin(me.bob * 4.2) * 0.012 * Math.min(1, me.v / 2),
        e = walk.eyes(dt);
      me.eye += ((m === 'sit' ? 1.18 : EYE) - me.eye) * Math.min(1, dt * 5);
      cam.position.copy(V(e.x, e.y, e.z + (m === 'sky' ? 0 : me.eye) + bob));
      if (m === 'sky' && !calm) {
        cam.position.x += Math.sin(U.time.value * 0.25) * 0.5;
        cam.position.z += Math.cos(U.time.value * 0.21) * 0.5;
      }
      cam.rotation.set(clamp(me.pitch + me.peekUp, -1.25, 1.35), me.yaw + me.peek + Math.PI, 0);
      if (m === 'bloom') bloomStep(dt);
    }
    shelfStep();
    helpStep(dt);
    wayStep(dt);
    if (follow) fliesStep();
    U.flare.value.w += dt;
    U.touch.value.w += dt;
    if (rising && U.rise.value < 40) U.rise.value += dt * 6.2;
    // through the falling water, in the air or on the way into the cave
    const out2 = cam.position.x * Math.cos(FALL) - cam.position.z * Math.sin(FALL),
      off = -cam.position.x * Math.sin(FALL) - cam.position.z * Math.cos(FALL),
      wetNow =
        m !== 'intro' &&
        Math.abs(off) < 1.2 &&
        (Math.abs(out2 - FR) < 0.55 || (cam.position.y < 3.4 && Math.abs(out2 - 9.9) < 0.35));
    if (wetNow && !wasWet && !calm) {
      U.drops.value = 1;
      sound.splash();
    }
    wasWet = wetNow;
    const tall = cam.aspect < 0.8,
      wide = tall ? 82 : cam.aspect < 1.3 ? 70 : 60,
      close = tall ? 64 : wide - 10,
      inFlower = m === 'bloom' || m === 'gift' || held?.it.bud,
      // closer once you stop at a shop, not every time you walk past one
      atShop = m === 'fly' ? fly?.s.shop : (shopIn >= 0 || me.near) && me.v < (me.path.length ? 2.2 : 0.5),
      fov = inFlower ? close - 6 : atShop ? close : wide;
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * (m === 'fly' ? 1.6 : m === 'walk' ? 2.2 : 4)));
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    U.eye.value.copy(cam.position);
    sound.at(cam.position);
  }

  setEasy(kept('shopli-mall-easy', true), true);

  // ---- the basket of an earlier visit, as far as it is in the mall today
  {
    const old = kept('shopli-mall-cart', null),
      same = old?.region === kit.region;
    set({
      cart: same ? old.cart.filter((id) => byId.has(id)) : [],
      budget: (same && old.budget) || BUDGET,
      night: !!living.want.night,
      rain: !!living.want.wet,
    });
    count();
    for (const rec of visit.garden) {
      if (!KINDS[rec.k]) continue;
      const g = flora.plant(rec),
        d = byId.get(rec.id);
      if (d && d.price < rec.p - 0.005) g.cheaper = rec.p - d.price;
    }
    keep('shopli-mall-visit', { ...visit, n: visit.n + 1 });
  }

  return {
    me,
    joy,
    keys,
    byId,
    info,
    flora,
    STOPS,
    PLACES,
    shopsList,
    finds,
    frame,
    heldStep,
    tap,
    drag,
    onWheel,
    spin: (dx, W) => shelf >= 0 && wheels.drag(shelf, dx / (W * 0.3)),
    spun: () => shelf >= 0 && wheels.drop(shelf),
    nextItem: (by) => shelf >= 0 && wheels.turn(shelf, by),
    pickFront: () => shelf >= 0 && toItem(wheels.front(shelf)),
    moment,
    reach,
    spotFor,
    land,
    openBud,
    toBud,
    setNight,
    setRain,
    goTo,
    goNext,
    setEasy,
    findBud,
    glideDown,
    leaveSpot,
    putBack,
    addHeld,
    takeOut,
    saveCart,
    closeGift,
    endIntro,
    hush,
    say,
    wantedIn,
    START,
    CAVE,
    CAVE_ITEM,
    holdsFlower: () => !!held?.it.bud,
    glowNear: () => (follow ? 2.4 : 1),
    look: walk.look,
    goShop: (i) => {
      leaveSpot();
      goTo(spotFor(i), null, 'fly');
    },
    showItem: (id) => toItem(itemOf(id)),
    attach: (camera) => {
      cam = camera;
      cam.rotation.order = 'YXZ';
      cam.position.copy(V(START.x, START.y, EYE));
    },
    meetCrowd: (c) => {
      crowd = c;
    },
    begin: () => {
      if (calm) {
        mode('walk');
        land(START);
        pointOn();
      } else mode('intro');
    },
    toggleSound: () => set({ sound: sound.toggle() }),
    stop: () => {
      clearTimeout(noteTimer);
      sound.close();
    },
  };
}
