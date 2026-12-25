// The shape of the place, shared by walking, shoppers and the camera.
// Plan coordinates are (x, y) with height z; the 3D scene uses (x, z, -y).
import * as THREE from 'three';
export const TAU = Math.PI * 2,
  RI = 10,
  RO = 13.7,
  PITCH = 4.4,
  TH0 = (215 * Math.PI) / 180,
  UMAX = 7,
  WALK_TOP = 2.47;
export const FALL = (56 * Math.PI) / 180,
  FR = 7.4,
  GARDEN_U = (215 - 108) / 360,
  DU = 3.4 / (TAU * RO);
export const SHOP_U = [0, 1, 2, 3, 4, 5].map((k) => 0.42 + k / 3);
export const BRIDGE: [number, number] = [1.47, 1.71];
export const th = (u) => TH0 - u * TAU,
  uAt = (x, y, near) => {
    const u = (TH0 - Math.atan2(y, x)) / TAU;
    return u + Math.round(near - u);
  };
export const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t;
export function h(u) {
  if (u < 0.37) return 4.4 * ((0.55 * u) / 0.37 + 0.45 * sm(0, 0.37, u));
  const k = Math.floor((u - 0.37) * 3 + 1e-9),
    f = u - 0.37 - k / 3;
  return 4.4 + (PITCH / 3) * (k + 0.35 * clamp((f - 0.1) / (1 / 3 - 0.1), 0, 1) + 0.65 * sm(0.1, 1 / 3, f));
}
export const V = (x, y, z) => new THREE.Vector3(x, z, -y);
export const P = (r, u, z) => V(r * Math.cos(th(u)), r * Math.sin(th(u)), z);
export const angTo = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
const PC = [5.4 * Math.cos(FALL), 5.4 * Math.sin(FALL)],
  ER = [Math.cos(FALL), Math.sin(FALL)];
export const poolR = (f) => 3.75 + 0.55 * Math.sin(2 * f + 1.2) + 0.32 * Math.sin(3 * f + 0.4) + 0.16 * Math.sin(5 * f);
export const PLINTH = [ER[0] * 14.7, ER[1] * 14.7];
const bA = P(RI + 0.1, BRIDGE[0], h(BRIDGE[0])),
  bB = P(RI + 0.1, BRIDGE[1], h(BRIDGE[1]));
/** Where feet are allowed. A spot is { zone, x, y, u, z }. step() slides along whatever is in the way. */
export function step(s, dx, dy) {
  let x = s.x + dx,
    y = s.y + dy;
  if (s.zone === 'ground') {
    let r = Math.hypot(x, y),
      a = Math.atan2(y, x);
    const u = uAt(x, y, 0.5);
    // foot of the ramp
    if (r > RI + 0.55 && uAt(s.x, s.y, 0) <= 0.001 && uAt(x, y, 0) > 0 && uAt(x, y, 0) < 0.05) {
      s.zone = 'ramp';
      s.x = x;
      s.y = y;
      s.u = uAt(x, y, 0);
      s.z = h(s.u);
      return s;
    }
    const t = -x * ER[1] + y * ER[0],
      q = x * ER[0] + y * ER[1];
    if (q > 9.7 && Math.abs(t) < 3.2) {
      // the cave and its mouth
      const w = q < 12.4 ? 1.35 : 2.5,
        tt = clamp(t, -w, w),
        qq = Math.min(q, 17.1);
      x = ER[0] * qq - ER[1] * tt;
      y = ER[1] * qq + ER[0] * tt;
      const px = x - PLINTH[0],
        py = y - PLINTH[1],
        d = Math.hypot(px, py);
      if (d < 0.95) {
        x = PLINTH[0] + (px / d) * 0.95;
        y = PLINTH[1] + (py / d) * 0.95;
      }
      s.x = x;
      s.y = y;
      s.z = -0.5 * sm(0.02, 0.3, (q - 10.4) / 8.2);
      s.u = u;
      return s;
    }
    const inShop = Math.abs(u - GARDEN_U) < DU * 0.86;
    const max = u > 0 && u < 0.215 ? 9.5 : inShop ? RO + 3.4 : RO - 0.6;
    if (r > max) {
      x *= max / r;
      y *= max / r;
      r = max;
    }
    if (inShop) [x, y] = room(x, y, GARDEN_U);
    else if (r > RO - 0.6) {
      x *= (RO - 0.6) / r;
      y *= (RO - 0.6) / r;
    }
    const qx = x - PC[0],
      qy = y - PC[1],
      d = Math.hypot(qx, qy),
      f = Math.atan2(qy, qx),
      pr = poolR(f) + 0.75;
    if (d < pr) {
      x = PC[0] + (qx / d) * pr;
      y = PC[1] + (qy / d) * pr;
    }
    s.x = x;
    s.y = y;
    s.u = u;
    s.z = 0;
    return s;
  }
  if (s.zone === 'bridge') {
    const ax = bA.x,
      ay = -bA.z,
      vx = bB.x - bA.x,
      vy = -bB.z + bA.z,
      L = Math.hypot(vx, vy),
      e = [vx / L, vy / L];
    let t = (x - ax) * e[0] + (y - ay) * e[1],
      w = clamp(-(x - ax) * e[1] + (y - ay) * e[0], -0.7, 0.7);
    if (t < 0.1 || t > L - 0.1) {
      const u0 = t < 1 ? BRIDGE[0] : BRIDGE[1];
      s.zone = 'ramp';
      const k = RI + 0.95;
      s.x = k * Math.cos(th(u0)) - 0 * w;
      s.y = k * Math.sin(th(u0));
      s.u = u0;
      s.z = h(u0);
      return s;
    }
    s.x = ax + e[0] * t - e[1] * w;
    s.y = ay + e[1] * t + e[0] * w;
    s.z = lerp(bA.y, bB.y, t / L);
    s.u = lerp(...BRIDGE, t / L);
    return s;
  }
  let u = uAt(x, y, s.u),
    r = Math.hypot(x, y);
  if (u < 0) {
    s.zone = 'ground';
    s.x = x;
    s.y = y;
    s.z = 0;
    s.u = uAt(x, y, 0.5);
    return s;
  }
  if (u > WALK_TOP) {
    const a = th(WALK_TOP);
    x = r * Math.cos(a);
    y = r * Math.sin(a);
    u = WALK_TOP;
  }
  const k = SHOP_U.findIndex((c) => Math.abs(u - c) < DU * 0.86),
    b = BRIDGE.find((q) => Math.abs(u - q) < 0.011);
  if (b !== undefined && r < RI + 0.7) {
    s.zone = 'bridge';
    const f = b === BRIDGE[0] ? 0.03 : 0.97;
    s.x = lerp(bA.x, bB.x, f);
    s.y = -lerp(bA.z, bB.z, f);
    s.z = lerp(bA.y, bB.y, f);
    s.u = u;
    return s;
  }
  const lo = RI + 0.85,
    hi = k >= 0 ? RO + 3.4 : RO - 0.45;
  if (r < lo || r > hi) {
    const c = clamp(r, lo, hi);
    x *= c / r;
    y *= c / r;
    r = c;
  }
  if (k >= 0) [x, y] = room(x, y, SHOP_U[k]);
  else if (r > RO - 0.45) {
    x *= (RO - 0.45) / r;
    y *= (RO - 0.45) / r;
  }
  s.x = x;
  s.y = y;
  s.u = uAt(x, y, s.u);
  s.z = h(k >= 0 && r > RO - 0.3 ? SHOP_U[k] : s.u);
  return s;
}
// inside a shop: keep to the walls and round the table
function room(x, y, u) {
  const a = th(u),
    er = [Math.cos(a), Math.sin(a)],
    et = [Math.sin(a), -Math.cos(a)];
  let q = x * er[0] + y * er[1],
    t = x * et[0] + y * et[1];
  if (q > RO - 0.5) {
    if (q > RO) t = clamp(t, -3, 3);
    q = Math.min(q, RO + 3.5);
    if (Math.abs(t) < 1.75 && q > RO + 0.72 && q < RO + 2.75) {
      const f = q - (RO + 0.72),
        b = RO + 2.75 - q,
        l = 1.75 - Math.abs(t),
        m = Math.min(f, b, l);
      if (m === f) q = RO + 0.72;
      else if (m === b) q = RO + 2.75;
      else t = Math.sign(t || 1) * 1.75;
    }
  }
  return [er[0] * q + et[0] * t, er[1] * q + et[1] * t];
}
export const shopSpot = (u, z, back = 0.1, side = 0) => {
  const a = th(u);
  return {
    x: Math.cos(a) * (RO + back) + Math.sin(a) * side,
    y: Math.sin(a) * (RO + back) - Math.cos(a) * side,
    z,
    u,
    zone: z < 0.2 ? 'ground' : 'ramp',
  };
};
