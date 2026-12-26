import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { angTo, clamp } from './scene/core';
import { U } from './scene/world';
import { useMall } from './store';

/** What loadMall puts together (kit.js). */
export type Kit = any;

const step = (dt: number) => Math.min(dt, 0.05);

/** You: moves first, so everything after it is drawn from where you are now. */
function Walker({ kit }: { kit: Kit }) {
  const { camera, gl, scene, size, viewport } = useThree();
  useEffect(() => {
    kit.play.attach(camera);
    gl.compile(scene, camera); // everything is ready before you move, so nothing halts you later
    kit.reflections.take(gl, scene);
    kit.play.begin();
    return () => kit.play.stop();
  }, [kit, camera, gl, scene]);
  useEffect(() => {
    kit.view.w = size.width;
    kit.view.h = size.height;
    kit.setHeight(size.height * viewport.dpr);
  }, [kit, size.width, size.height, viewport.dpr]);
  useFrame((_, dt) => kit.play.frame(step(dt)), -2);
  useFrame(() => {
    if (kit.reflections.stale()) kit.reflections.take(gl, scene);
  }, -1);
  return null;
}

/** Rain, birds, butterflies, and the hour. */
function Weather({ kit }: { kit: Kit }) {
  useFrame(({ camera }, dt) => kit.living.step(step(dt), camera.position));
  return (
    <>
      <primitive object={kit.groups.air} />
      <primitive object={kit.groups.living} />
    </>
  );
}

function Flowers({ kit }: { kit: Kit }) {
  useFrame(({ camera }, dt) => kit.flora.step(step(dt), camera.position, kit.play.glowNear()));
  return <primitive object={kit.groups.flora} />;
}

/** Shops: products travel round the table and turn to face you, and the one you are led to hops. */
function Shops({ kit }: { kit: Kit }) {
  useFrame(({ camera }, frame) => {
    const dt = step(frame);
    kit.rooms.step(dt, camera.position);
    kit.fronts.step(dt, camera.position, kit.calm);
    kit.wheels.step(dt, camera.position, kit.calm);
    kit.windows.step(dt, camera.position, kit.calm);
    for (const it of kit.shop.items) {
      const away = it.pos.distanceTo(camera.position);
      it.g.visible = away < 24;
      if (!it.g.visible) continue;
      for (const o of it.small ?? []) o.visible = away < 13;
      if (away < 9 && it.cell[5] === 'cut') {
        const to = angTo(it.face, Math.atan2(camera.position.x - it.pos.x, camera.position.z - it.pos.z));
        it.spin.rotation.y = it.cave ? to : clamp(to, -0.62, 0.62);
      }
      const lit = it.shop < 0 ? 1 : U.wake.value[it.shop];
      it.lure = Math.max(0, it.lure - dt);
      it.mt.uniforms.glow.value = clamp(it.lure, 0, 1) + 0.3 * it.first - 0.5 * (1 - lit) * (1 - it.first);
      it.spin.position.y = Math.abs(Math.sin(it.lure * 5)) * 0.06;
    }
    kit.trail.follow();
  });
  return <primitive object={kit.groups.shops} />;
}

function Trail({ kit }: { kit: Kit }) {
  useFrame((_, dt) => kit.trail.step(step(dt)));
  return <primitive object={kit.groups.trail} />;
}

/** The other shoppers. They are fetched after the doors open. */
function Shoppers({ kit }: { kit: Kit }) {
  const [crowd, setCrowd] = useState<any>(null);
  const view = useMemo(
    () => ({ frustum: new THREE.Frustum(), m: new THREE.Matrix4(), far: { x: 99, y: 99, z: 0 } }),
    [],
  );
  useEffect(() => {
    let here = true;
    kit
      .loadCrowd()
      .then((c: any) => here && setCrowd(c))
      .catch(() => undefined); // an empty mall still works
    return () => {
      here = false;
    };
  }, [kit]);
  useFrame(({ camera }, dt) => {
    if (!crowd) return;
    view.frustum.setFromProjectionMatrix(view.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    crowd.step(step(dt), useMall.getState().mode === 'walk' ? kit.play.me : view.far, camera.position, view.frustum);
  });
  return <primitive object={kit.groups.people} />;
}

/** Drops that run down in front of you after you fly through the waterfall. */
function Drops({ kit }: { kit: Kit }) {
  const mesh = useMemo(kit.makeDrops as () => THREE.Mesh, [kit]);
  useFrame((_, dt) => {
    U.drops.value = Math.max(0, U.drops.value - step(dt) / 3.2);
    mesh.visible = U.drops.value > 0.01;
  });
  return <primitive object={mesh} />;
}

/** What you are holding, in front of you. */
function Hand({ kit }: { kit: Kit }) {
  useFrame((_, dt) => kit.play.heldStep(step(dt)));
  return <primitive object={kit.groups.hand} />;
}

/** Lowers the resolution until frames come fast enough to walk smoothly, and never raises it again. */
function KeepSmooth({ from }: { from: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const seen = useRef({ frames: 0, mean: 1 / 60, dpr: from });
  useFrame((_, dt) => {
    const s = seen.current;
    if (dt > 0.25 || ++s.frames < 24) return;
    s.mean += (dt - s.mean) * 0.05;
    if (s.frames < 70 || s.mean < 0.0215 || s.dpr <= 0.7) return;
    // far too slow takes one big step, a little slow a small one
    s.dpr = Math.max(0.7, s.dpr * Math.max(0.68, Math.min(0.9, Math.sqrt(0.0185 / s.mean))));
    s.frames = 0;
    s.mean = 1 / 60;
    setDpr(s.dpr);
  });
  return null;
}

type Job = 'walk' | 'look' | 'spin';
interface Finger {
  job: Job;
  x: number;
  y: number;
  /** Where the stick has its middle. */
  x0: number;
  y0: number;
  far: number;
  at: number;
}
/** How far the thumb moves for a full push. */
const THROW = 46;

export default function Scene({ kit, label }: { kit: Kit; label: string }) {
  const dpr = Math.min(window.devicePixelRatio || 1, kit.small ? 1.4 : 1.5);
  const box = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, Finger>());
  const { play } = kit;
  const busy = (job: Job) => [...fingers.current.values()].some((f) => f.job === job);

  /** The stick stands wherever the thumb lands, and follows it when it slides away. */
  const stick = (f: Finger | null) => {
    const { joy } = play;
    const el: HTMLElement | null = kit.stick;
    if (!f) {
      Object.assign(joy, { on: false, x: 0, y: 0 });
      if (el) {
        el.dataset.on = '';
        el.style.transform = '';
        (el.firstElementChild as HTMLElement).style.transform = '';
      }
      return;
    }
    let dx = f.x - f.x0;
    let dy = f.y - f.y0;
    const l = Math.hypot(dx, dy);
    if (l > THROW * 1.35) {
      const k = 1 - (THROW * 1.35) / l;
      f.x0 += dx * k;
      f.y0 += dy * k;
    }
    const n = Math.max(1, l / THROW);
    dx /= n;
    dy /= n;
    Object.assign(joy, { on: true, x: dx / THROW, y: dy / THROW });
    if (!el) return;
    el.dataset.on = 'yes';
    el.style.transform = `translate(${f.x0 - el.offsetLeft - el.offsetWidth / 2}px, ${f.y0 - el.offsetTop - el.offsetHeight / 2}px)`;
    (el.firstElementChild as HTMLElement).style.transform = `translate(${dx}px, ${dy}px)`;
  };

  const down = (e: React.PointerEvent) => {
    const s = useMall.getState();
    if (s.mode === 'intro') return play.endIntro();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const b = box.current!.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    const wide = b.width > b.height;
    const thumb =
      !s.easy && e.pointerType !== 'mouse' && x < b.width * (wide ? 0.4 : 0.48) && y > b.height * (wide ? 0.35 : 0.6);
    const job: Job =
      s.mode === 'walk' && !s.sheet && thumb && !busy('walk')
        ? 'walk'
        : s.mode === 'walk' && !busy('look') && play.onWheel(x, y, b.width, b.height)
          ? 'spin'
          : 'look';
    const f = { job, x, y, x0: x, y0: y, far: 0, at: e.timeStamp };
    fingers.current.set(e.pointerId, f);
    if (job === 'walk') stick(f);
  };
  const move = (e: React.PointerEvent) => {
    const f = fingers.current.get(e.pointerId);
    if (!f) return;
    const b = box.current!.getBoundingClientRect();
    const dx = e.clientX - b.left - f.x;
    const dy = e.clientY - b.top - f.y;
    f.x += dx;
    f.y += dy;
    f.far += Math.hypot(dx, dy);
    if (f.job === 'walk') {
      if (useMall.getState().mode === 'walk') return stick(f);
      f.job = 'look'; // you picked something up with the other hand
      stick(null);
    }
    if (f.far < 6) return;
    if (f.job === 'spin') return play.spin(dx, b.width);
    play.look(true);
    play.drag(dx, dy, b.width);
  };
  const up = (e: React.PointerEvent, tapped: boolean) => {
    const f = fingers.current.get(e.pointerId);
    if (!f) return;
    fingers.current.delete(e.pointerId);
    if (f.job === 'walk') stick(null);
    if (f.job === 'spin') play.spun();
    if (!busy('look')) play.look(false);
    const quick = f.job !== 'walk' || e.timeStamp - f.at < 260;
    if (tapped && quick && f.far < 10) {
      const b = box.current!.getBoundingClientRect();
      play.tap(f.x, f.y, b.width, b.height);
    }
  };
  useEffect(() => () => stick(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => up(e, true)}
      onPointerCancel={(e) => up(e, false)}
    >
      <Canvas
        linear
        flat
        dpr={dpr}
        events={undefined}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 80, near: 0.08, far: 90 }}
        scene={{ background: new THREE.Color('#0a0e0d') }}
      >
        <Walker kit={kit} />
        <primitive object={kit.groups.world} />
        <primitive object={kit.groups.cave} />
        <Weather kit={kit} />
        <Shops kit={kit} />
        <Flowers kit={kit} />
        <Trail kit={kit} />
        <Shoppers kit={kit} />
        <Hand kit={kit} />
        <Drops kit={kit} />
        <KeepSmooth from={dpr} />
      </Canvas>
    </div>
  );
}
