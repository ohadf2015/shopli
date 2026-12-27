import { useEffect, useRef, useState } from 'react';
import { backCloses, type BackHold } from '../../lib/back-closes';
import { MALL_PATH } from '../../lib/mall-path';
import { trackConversion } from '../../lib/analytics';
import { ALL_REGIONS } from '../../lib/regions';
import { regionForVisitor } from '../../lib/visitor-region';
import { again, outdated, settled } from './again';
import { covered, uncover } from './back';
import type { Sorry } from './Curtain';
import Hud from './Hud';
import { loadMall } from './kit';
import css from './mall.module.css';
import Scene, { type Kit } from './Scene';
import { FRESH, useMall } from './store';

const LABEL =
  'A 3D shopping mall inside a deep stone well hung with plants, with a waterfall in the middle. Walk with the arrow keys and drag to look around, or open Shops and map and choose where to go.';

/** ?region= wins, then where this device seems to be. */
function shopperRegion(): string {
  const asked = new URLSearchParams(window.location.search).get('region');
  if (ALL_REGIONS.some((r) => r.code === asked)) return asked!;
  return regionForVisitor(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language) ?? 'eu';
}

function has3D(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

export default function Mall({ font, build }: { font: string; build: string }) {
  const [kit, setKit] = useState<Kit>(null);
  const [queue, setQueue] = useState<{ ids: string[]; at: number; opened: boolean }>({ ids: [], at: 0, opened: false });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    useMall.setState(FRESH);
    const setSorry = (sorry: Sorry) => useMall.setState({ sorry });
    (async () => {
      if (!has3D()) return setSorry('webgl');
      const region = shopperRegion();
      const res = await fetch(`/api/mall/stock?region=${region}`, { cache: 'no-cache' });
      const day = res.ok ? await res.json() : null;
      if (!day) throw new Error(`stock: ${res.status}`);
      // A phone can reopen a tab from a copy it saved days ago, whose files no longer fit together.
      if (outdated(build, day.build) && again()) return;
      if (!day.items.length) return setSorry('empty');
      useMall.setState({ doors: day.shops });
      const built: Kit = await loadMall(day, {
        base: MALL_PATH,
        font,
        small: Math.min(window.innerWidth, window.innerHeight) < 600,
        calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onProgress: (p: number) => useMall.setState({ progress: p }),
      });
      built.asOf = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
        new Date(day.asOf),
      );
      built.door = new URLSearchParams(window.location.search).get('shop');
      built.budgetMost = useMall.getState().budget * 4;
      settled();
      setKit(built);
    })().catch((err) => {
      console.error('mall', err);
      trackConversion('mall_load_failed', { reason: String(err?.message ?? err).slice(0, 120) });
      if (again()) return;
      settled();
      setSorry('load');
    });
  }, [font, build]);

  useEffect(() => {
    if (!kit) return;
    const { keys, putBack } = kit.play;
    const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches?.('input, button, a')) return;
      const s = useMall.getState();
      if (s.mode === 'intro') return kit.play.endIntro();
      if (e.key === 'Escape') return s.sheet ? useMall.setState({ sheet: null }) : putBack();
      if (e.key.startsWith('Arrow')) e.preventDefault();
      keys.add(name(e));
    };
    const up = (e: KeyboardEvent) => keys.delete(name(e));
    const blur = () => keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [kit]);

  // The phone's Back button closes what lies over the mall before it leaves the page.
  const over = useMall(covered);
  const hold = useRef<BackHold | null>(null);
  useEffect(() => {
    if (!kit) return;
    if (!over) {
      const spent = hold.current;
      hold.current = null;
      return spent?.release();
    }
    if (hold.current) return;
    const mine = backCloses(() => {
      if (hold.current !== mine) return;
      hold.current = null;
      uncover(useMall.getState(), { setState: useMall.setState, putBack: kit.play.putBack, closeGift: kit.play.closeGift });
    });
    hold.current = mine;
  }, [kit, over]);
  useEffect(() => () => hold.current?.drop(), []);

  const belt = {
    queue: queue.ids,
    at: queue.at,
    opened: queue.opened,
    start: () => {
      setQueue({ ids: useMall.getState().cart, at: 0, opened: false });
      kit.play.leaveSpot();
      kit.play.hush();
      useMall.setState({ sheet: null, mode: 'belt' });
    },
    // The answer on the sheet changes once the other tab is on its way.
    open: () => setTimeout(() => setQueue((q) => ({ ...q, opened: true })), 400),
    next: () => setQueue((q) => ({ ...q, at: q.at + 1, opened: false })),
    quit: () => useMall.setState({ mode: 'walk' }),
  };

  return (
    <main className={css.mall} style={{ fontFamily: font }}>
      {kit && <Scene kit={kit} label={LABEL} />}
      {kit && <Hud kit={kit} belt={belt} />}
    </main>
  );
}
