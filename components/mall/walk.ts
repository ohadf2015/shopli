// How you move: the stick, the keys, a finger that looks around, and being walked to a place.
import { RI, RO, TAU, WALK_TOP, uAt, h, clamp, lerp, angTo, step } from './scene/core';
import { BENCH } from './scene/crowd';

export const heading = (dx, dy) => Math.atan2(dx, -dy);
/** How far `a` gets towards 1 in `dt` seconds: the same at 30 and at 120 frames a second. */
const ease = (rate, dt) => 1 - Math.exp(-dt * rate);

const WALK = 3.5,
  RUN = 5,
  LED = 4.8,
  /** The part of the stick that does nothing, so a resting thumb stays still. */
  REST = 0.13,
  /** The middle of the walkway. */
  LANE = (RI + 0.85 + RO - 0.45) / 2,
  UP = 1.35,
  DOWN = -1.25;

export function createWalk({ me, beds, people, inShop, facing, counter }) {
  const joy = { x: 0, y: 0, on: false },
    keys = new Set<string>(),
    look = { on: false, x: 0, y: 0, vx: 0, vy: 0, idle: 9 },
    eye = { x: me.x, y: me.y, z: me.z };

  let easy = false,
    /** At a table: 1 while you are being stopped in front of it, 2 once you let go there. */
    stood = 0;

  /** Keeps you out of flower beds and benches. */
  function clear(s) {
    if (s.zone !== 'ground') return;
    const out = (x, y, R) => {
      const dx = s.x - x,
        dy = s.y - y,
        l = Math.hypot(dx, dy);
      if (l < R && l > 0) {
        s.x = x + (dx / l) * R;
        s.y = y + (dy / l) * R;
      }
    };
    for (const [x, y, r] of beds) out(x, y, r * 0.7 + 0.2);
    for (const [x, y] of BENCH) out(x, y, 0.95);
  }

  // ---- looking around: the view follows the finger closely and rolls out after a flick
  function drag(dx, dy, W, zoom) {
    // Guided, the view sticks to the finger like a picture you pull. With the stick, a swipe turns
    // you its way, as games do: half way round in one swipe across a phone.
    const k = ((easy ? -0.45 : 1) * Math.PI * zoom) / clamp(W, 340, 620);
    look.x -= dx * k;
    look.y -= dy * k * (easy ? 1 : 0.72);
    me.settle = null;
  }
  function lookStep(dt) {
    const k = look.on ? ease(34, dt) : ease(9, dt),
      dx = look.x * k,
      dy = look.y * k;
    look.x -= dx;
    look.y -= dy;
    look.idle = look.on ? 0 : look.idle + dt;
    if (me.path.length) {
      // being walked: a look aside eases back once you let go
      me.peek = clamp(me.peek + dx, -2.4, 2.4);
      me.peekUp = clamp(me.peekUp + dy, -1, 1.1);
      if (look.idle > 0.5) {
        me.peek *= Math.exp(-dt * 1.6);
        me.peekUp *= Math.exp(-dt * 1.6);
      }
      return;
    }
    me.yaw += me.peek + dx;
    me.pitch = clamp(me.pitch + me.peekUp + dy, DOWN, UP);
    me.peek = me.peekUp = 0;
    // guided: once you let go, the view levels out, and settles on what you stand in front of
    if (!easy || look.idle < 0.7 || me.settle) return;
    const f = facing(),
      off = f ? angTo(me.yaw, f.y) : 0,
      on = f && Math.abs(off) < 0.8;
    me.pitch += ((on ? f.p : 0.04) - me.pitch) * ease(1.6, dt);
    if (on) me.yaw += off * ease(1.8, dt);
  }

  // ---- being walked: you head for a point a little way ahead, so corners come out round
  function ahead(L) {
    let x = me.x,
      y = me.y;
    for (const n of me.path) {
      const l = Math.hypot(n.x - x, n.y - y);
      if (l >= L) return { x: x + ((n.x - x) * L) / l, y: y + ((n.y - y) * L) / l };
      L -= l;
      x = n.x;
      y = n.y;
    }
    return { x, y };
  }
  function pathStep(dt, onEnd) {
    const n = me.path[0],
      last = me.path.length === 1,
      l = Math.hypot(n.x - me.x, n.y - me.y),
      left = l + Math.min(7, me.path.length - 1) * 1.3;
    me.v += (Math.min(LED, 0.7 + left * 1.5) - me.v) * ease(3.6, dt);
    const a = last ? n : ahead(0.75),
      d = Math.hypot(a.x - me.x, a.y - me.y),
      s = Math.min(d, me.v * dt);
    if (d > 1e-4) {
      me.x += ((a.x - me.x) / d) * s;
      me.y += ((a.y - me.y) / d) * s;
    }
    me.zone = n.zone;
    me.u = n.u;
    if (n.zone === 'ground') me.z = n.z ?? 0;
    else if (n.zone === 'bridge') me.z = n.z;
    else {
      me.u = uAt(me.x, me.y, n.u);
      me.z = h(clamp(Math.hypot(me.x, me.y) > RO - 0.2 ? n.u : me.u, 0, WALK_TOP));
    }
    const far = ahead(clamp(me.v * 0.8, 1.3, 3.4)),
      arriving = last && l < 1.8,
      want = arriving && n.face !== undefined ? n.face : heading(far.x - me.x, far.y - me.y);
    if (l > 0.3 || n.face !== undefined) {
      me.w += (clamp(angTo(me.yaw, want) * 3.4, -2.3, 2.3) - me.w) * ease(9, dt);
      me.yaw += me.w * dt;
    }
    me.pitch += ((arriving ? (n.pitch ?? -0.05) : 0) - me.pitch) * ease(2, dt);
    // passed once you are nearer to the step after it
    const m = me.path[1];
    if (last ? l >= 0.06 : l >= 0.5 && Math.hypot(m.x - me.x, m.y - me.y) > Math.hypot(m.x - n.x, m.y - n.y)) return;
    me.path.shift();
    if (me.path.length) return;
    me.v = me.w = 0;
    if (n.face !== undefined) me.settle = { y: n.face, p: n.pitch ?? -0.05, t: 0.9 };
    onEnd(n);
  }

  /** Walking into a wall turns you along it, so holding the stick forward always gets you somewhere. */
  function alongWall(dt, wanted, moved) {
    if (moved > wanted * 0.5) {
      me.stuck = Math.max(0, me.stuck - dt * 2);
      return;
    }
    me.stuck += dt;
    if (me.stuck < 0.08) return;
    let best = 0,
      far = 0;
    for (const a of [0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2]) {
      const s = { zone: me.zone, x: me.x, y: me.y, u: me.u, z: me.z };
      for (let i = 0; i < 4; i++) {
        step(s, Math.sin(me.yaw + a) * 0.25, -Math.cos(me.yaw + a) * 0.25);
        clear(s);
      }
      const d = Math.hypot(s.x - me.x, s.y - me.y) - Math.abs(a) * 0.12;
      if (d > far) {
        far = d;
        best = a;
      }
    }
    me.w += best * 5 * dt;
  }

  /** What stick and keys ask for: forward and to the right, each -1 to 1. */
  function asked() {
    const key = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let f = key('w', 'ArrowUp') - key('s', 'ArrowDown'),
      s = key('d', 'ArrowRight') - key('a', 'ArrowLeft');
    if (joy.on) {
      const l = Math.hypot(joy.x, joy.y);
      if (l > REST) {
        const k = Math.min(1, (l - REST) / (0.92 - REST)) ** 1.3 / l;
        f -= joy.y * k;
        s += joy.x * k;
      }
    }
    return [clamp(f, -1, 1), clamp(s, -1, 1)];
  }

  function walkStep(dt, onEnd) {
    const [f, s] = asked(),
      pushed = f !== 0 || s !== 0;
    if (pushed && me.path.length) {
      me.path = [];
      me.then = null;
    }
    lookStep(dt);
    if (me.path.length) return pathStep(dt, onEnd);
    if (me.settle) {
      const q = me.settle;
      me.yaw += angTo(me.yaw, q.y) * ease(5, dt);
      me.pitch += (q.p - me.pitch) * ease(5, dt);
      if ((q.t -= dt) < 0 || pushed) me.settle = null;
    }
    // One thumb: pushing aside steers. With the other thumb looking around, it sidesteps instead.
    const two = look.idle < 0.9,
      r0 = Math.hypot(me.x, me.y),
      hall = me.zone === 'ramp' && r0 < RO - 0.3;
    let turn = two ? 0 : -s * Math.abs(s) * (f < -0.2 ? 0.9 : 1.75);
    // straight on along the walkway: it leads you round its bend and keeps you off the walls
    let ax = 0,
      ay = 0;
    if (hall && f > 0.5 && Math.abs(s) < 0.4 && !two) {
      const a = Math.atan2(me.y, me.x),
        t = [heading(Math.sin(a), -Math.cos(a)), heading(-Math.sin(a), Math.cos(a))]
          .map((q) => angTo(me.yaw, q))
          .sort((p, q) => Math.abs(p) - Math.abs(q))[0];
      if (Math.abs(t) < 0.95) {
        const pull = f * (1 - Math.abs(s) / 0.4);
        turn += t * 1.5 * pull;
        const inward = clamp(LANE - r0, -0.7, 0.7) * 0.8 * pull;
        ax = (me.x / r0) * inward;
        ay = (me.y / r0) * inward;
      }
    }
    // push once more after you stopped there, and you walk on into the shop
    const at = counter();
    if (!at) stood = 0;
    else if (stood === 1 && !pushed) stood = 2;
    if (at && stood < 2 && f > 0.2 && Math.abs(s) < 0.6 && Math.abs(angTo(me.yaw, at.face)) < 1.15) {
      stood = 1;
      const dx = at.x - me.x,
        dy = at.y - me.y,
        l = Math.hypot(dx, dy),
        go = Math.min(l, 2.4 * dt, l * ease(5, dt));
      me.vx = me.vy = me.w = me.fast = 0;
      me.v = l < 0.12 ? 0 : 0.5;
      if (l > 0.01) {
        me.x += (dx / l) * go;
        me.y += (dy / l) * go;
      }
      me.yaw += angTo(me.yaw, at.face) * ease(4, dt);
      if (!two) me.pitch += (at.pitch - me.pitch) * ease(3, dt);
      return;
    }
    me.w += (turn - me.w) * ease(11, dt);
    me.yaw += me.w * dt;
    me.fast = f > 0.93 ? Math.min(1, me.fast + dt / 1.4) : Math.max(0, me.fast - dt * 3);
    const top = lerp(WALK, RUN, me.fast ** 2),
      side = two ? 0.8 : 0.5,
      sin = Math.sin(me.yaw),
      cos = Math.cos(me.yaw),
      go = f * (f < 0 ? 0.65 : 1) * top,
      across = s * side * WALK,
      k = ease(pushed ? 9 : 13, dt);
    // to the right of where you look: a quarter turn clockwise in the plan
    me.vx += (sin * go - cos * across + ax - me.vx) * k;
    me.vy += (-cos * go - sin * across + ay - me.vy) * k;
    me.v = Math.hypot(me.vx, me.vy);
    const wanted = me.v * dt;
    if (wanted > 1e-5) {
      const x0 = me.x,
        y0 = me.y,
        u0 = me.u,
        z0 = me.zone;
      step(me, me.vx * dt, me.vy * dt);
      clear(me);
      const moved = Math.hypot(me.x - x0, me.y - y0);
      if (f > 0.35 && Math.abs(s) < 0.6 && wanted > 0.004) alongWall(dt, wanted, moved);
      if (hall && z0 === 'ramp' && me.zone === 'ramp') {
        // the walkway bends, so you bend with it
        const bend = Math.abs(Math.sin(angTo(Math.atan2(me.y, me.x), Math.atan2(-cos, sin))));
        me.yaw -= clamp(me.u - u0, -0.02, 0.02) * TAU * bend * (f > 0 ? 1 : 0.4);
      }
      if (f > 0.4 && look.idle > 2.2) {
        const rest = me.zone === 'ground' && !inShop() ? 0.1 : -0.02;
        me.pitch += (rest - me.pitch) * ease(0.6, dt);
      }
      around(dt);
    }
    me.bob += me.v * dt;
  }

  /** You go round other people instead of being pushed back by them. */
  function around(dt) {
    for (const w of people()) {
      if (Math.abs(w.z - me.z) > 0.8) continue;
      const dx = me.x - w.x,
        dy = me.y - w.y,
        l = Math.hypot(dx, dy);
      if (l > 0.6 || !l) continue;
      const vx = me.vx / (me.v || 1),
        vy = me.vy / (me.v || 1),
        // whichever side you are already on
        out = -dx * vy + dy * vx >= 0 ? 1 : -1,
        k = (0.6 - l) * ease(14, dt);
      step(me, -vy * out * k * 1.5 + (dx / l) * k * 0.3, vx * out * k * 1.5 + (dy / l) * k * 0.3);
      clear(me);
    }
  }

  /** Where your eyes are: steps up and down, and hops between floors, are ironed out. */
  function eyes(dt) {
    if (Math.hypot(me.x - eye.x, me.y - eye.y) + Math.abs(me.z - eye.z) > 1.6)
      Object.assign(eye, { x: me.x, y: me.y, z: me.z });
    const k = ease(26, dt);
    eye.x += (me.x - eye.x) * k;
    eye.y += (me.y - eye.y) * k;
    eye.z += (me.z - eye.z) * ease(9, dt);
    return eye;
  }
  return {
    joy,
    keys,
    clear,
    drag,
    walkStep,
    lookStep,
    eyes,
    /** Guided or walking by yourself. */
    guide(on: boolean) {
      easy = on;
      Object.assign(joy, { on: false, x: 0, y: 0 });
    },
    look: (on: boolean) => {
      look.on = on;
    },
    /** Stand still at once, as when a sheet opens or you are set down somewhere. */
    halt() {
      Object.assign(me, { v: 0, vx: 0, vy: 0, w: 0, fast: 0 });
      look.x = look.y = 0;
    },
  };
}
