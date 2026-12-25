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
    kit.reflections.take(gl, scene);
    kit.play.begin();
    return () => kit.play.stop();
  }, [kit, camera, gl, scene]);
  useEffect(() => kit.setHeight(size.height * viewport.dpr), [kit, size.height, viewport.dpr]);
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

/** Shelves: products turn to face you, and the one you are led to hops. */
function Shops({ kit }: { kit: Kit }) {
  useFrame(({ camera }, dt) => {
    kit.rooms.step(step(dt), camera.position);
    for (const it of kit.shop.items) {
      const away = it.pos.distanceTo(camera.position);
      it.g.visible = away < 26;
      if (away < 8 && it.cell[5] === 'cut') {
        const to = angTo(it.face, Math.atan2(camera.position.x - it.pos.x, camera.position.z - it.pos.z));
        it.spin.rotation.y = it.cave ? to : clamp(to, -0.62, 0.62);
      }
      const lit = it.shop < 0 ? 1 : U.wake.value[it.shop];
      it.lure = Math.max(0, it.lure - step(dt));
      it.mt.uniforms.glow.value = clamp(it.lure, 0, 1) - 0.62 * (1 - lit);
      it.spin.position.y = Math.abs(Math.sin(it.lure * 5)) * 0.06;
      if (it.cell[5] !== 'cut') it.spin.rotation.y = 0;
      if (it.lift > 0) {
        // the shop's first product rises from the table and shows itself from both sides
        it.lift = Math.max(0, it.lift - step(dt) / 3.4);
        const k = clamp((0.78 - it.lift) / 0.78, 0, 1);
        it.spin.position.y += Math.sin(k * Math.PI) ** 0.8 * 0.16;
        it.spin.rotation.y += Math.sin(k * Math.PI * 4) * Math.sin(k * Math.PI) * 0.38;
        it.mt.uniforms.glow.value += Math.sin(k * Math.PI) * 0.35;
      }
    }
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

/** Lowers the resolution when frames come too slowly, and never raises it again. */
function KeepSmooth({ from }: { from: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const seen = useRef({ frames: 0, slow: 0, dpr: from });
  useFrame((_, dt) => {
    const s = seen.current;
    if (dt > 0.4 || ++s.frames < 40) return;
    s.slow += ((dt > 0.03 ? 1 : 0) - s.slow) * 0.03;
    if (s.slow < 0.6 || s.dpr <= 0.8) return;
    s.dpr = Math.max(0.8, s.dpr * 0.82);
    s.slow = s.frames = 0;
    setDpr(s.dpr);
  });
  return null;
}

export default function Scene({ kit, label }: { kit: Kit; label: string }) {
  const dpr = Math.min(window.devicePixelRatio || 1, kit.small ? 1.75 : 1.5);
  const box = useRef<HTMLDivElement>(null);
  const finger = useRef<{ id: number; x: number; y: number; far: number } | null>(null);
  const { play } = kit;
  const lift = (e: React.PointerEvent, tapped: boolean) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    finger.current = null;
    play.look(false);
    const b = box.current!.getBoundingClientRect();
    if (tapped && f.far < 9) play.tap(e.clientX - b.left, e.clientY - b.top, b.width, b.height);
  };
  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
      onPointerDown={(e) => {
        if (useMall.getState().mode === 'intro') return play.endIntro();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
      }}
      onPointerMove={(e) => {
        const f = finger.current;
        if (!f || f.id !== e.pointerId) return;
        const dx = e.clientX - f.x;
        const dy = e.clientY - f.y;
        f.x = e.clientX;
        f.y = e.clientY;
        f.far += Math.hypot(dx, dy);
        if (f.far < 6) return;
        play.look(true);
        play.drag(dx, dy, box.current!.clientHeight);
      }}
      onPointerUp={(e) => lift(e, true)}
      onPointerCancel={(e) => lift(e, false)}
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
