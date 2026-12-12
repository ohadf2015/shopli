import { useCallback, useEffect, useRef, useState } from 'react';
import RailCard from './RailCard';
import { trackConversion } from '../lib/analytics';
import { feedCopy, type FeedChipId, type FeedNumbers } from '../lib/feed-copy';
import type { FeedCard } from '../lib/feed';

/**
 * The home deal feed: chips above a grid, "Load more" below it.
 *
 * The first batch arrives rendered by the server, so the products are in the
 * page before any script runs. Chips are real links (`?feed=drops`) that the
 * script upgrades: it fetches the chip's cards from /api/feed and rewrites the
 * address, so a shared link opens on the same chip. "Load more" is a button, not
 * infinite scroll, so the footer and the links below stay reachable.
 */

export interface HomeFeedProps {
  region: string;
  lang: string;
  rtl: boolean;
  sym: string;
  chip: FeedChipId;
  cards: FeedCard[];
  next: number | null;
  chips: Array<{ id: FeedChipId; count: number }>;
  underAmount: string;
  numbers: FeedNumbers;
  /** Cards the first load asked for; later batches are larger. */
  batch: number;
  laterBatch: number;
}

interface Loaded {
  cards: FeedCard[];
  next: number | null;
}

const feedHref = (region: string, chip: FeedChipId) => (chip === 'all' ? `/${region}` : `/${region}?feed=${chip}`);

export default function HomeFeed(props: HomeFeedProps) {
  const { region, lang, rtl, sym, chips, underAmount, numbers, batch, laterBatch } = props;
  const t = feedCopy(lang);
  const [chip, setChip] = useState<FeedChipId>(props.chip);
  const [state, setState] = useState<Loaded>({ cards: props.cards, next: props.next });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<'chip' | 'more' | null>(null);
  const [announce, setAnnounce] = useState('');
  const gridRef = useRef<HTMLDivElement>(null);
  const cache = useRef(new Map<FeedChipId, Loaded>([[props.chip, { cards: props.cards, next: props.next }]]));
  const seq = useRef(0);
  const firstNew = useRef<string | null>(null);

  const label = (id: FeedChipId) => (id === 'under' ? t.under(underAmount) : t.chips[id]);

  const fetchBatch = useCallback(
    async (id: FeedChipId, offset: number, count: number): Promise<Loaded> => {
      const url = `/api/feed?region=${encodeURIComponent(region)}&chip=${id}&offset=${offset}&count=${count}`;
      const res = await fetch(url);
      const body = await res.json();
      if (!body?.success) throw new Error('feed');
      return { cards: body.cards as FeedCard[], next: typeof body.next === 'number' ? body.next : null };
    },
    [region]
  );

  const select = async (id: FeedChipId) => {
    if (id === chip) return;
    const from = chip;
    const mine = ++seq.current;
    setChip(id);
    setFailed(null);
    const writeUrl = (to: FeedChipId) => {
      try {
        window.history.replaceState(window.history.state, '', feedHref(region, to));
      } catch {
        /* the address is a courtesy; the feed works without it */
      }
    };
    writeUrl(id);
    const cached = cache.current.get(id);
    trackConversion('feed_chip_select', { region, chip: id, from_chip: from, cached: !!cached });
    if (cached) {
      setState(cached);
      setAnnounce(t.shown(cached.cards.length));
      return;
    }
    setBusy(true);
    try {
      const got = await fetchBatch(id, 0, batch);
      if (mine !== seq.current) return;
      cache.current.set(id, got);
      setState(got);
      setAnnounce(t.shown(got.cards.length));
    } catch {
      if (mine === seq.current) {
        // Keep the chip and the cards in step: go back to the filter that is still on screen.
        setChip(from);
        writeUrl(from);
        setFailed('chip');
      }
    } finally {
      if (mine === seq.current) setBusy(false);
    }
  };

  const loadMore = async () => {
    if (busy || state.next == null) return;
    const mine = seq.current;
    const before = state.cards.length;
    setBusy(true);
    setFailed(null);
    try {
      const got = await fetchBatch(chip, state.next, before >= 2 * batch ? laterBatch : batch);
      if (mine !== seq.current) return;
      const seen = new Set(state.cards.map((c) => c.productId));
      const fresh = got.cards.filter((c) => !seen.has(c.productId));
      const merged: Loaded = { cards: [...state.cards, ...fresh], next: got.next };
      firstNew.current = fresh[0]?.productId ?? null;
      cache.current.set(chip, merged);
      setState(merged);
      setAnnounce(t.shown(merged.cards.length));
      trackConversion('feed_load_more', {
        region,
        chip,
        loaded_before: before,
        batch_size: fresh.length,
        loaded_after: merged.cards.length,
        has_more: merged.next != null,
      });
    } catch {
      if (mine === seq.current) setFailed('more');
    } finally {
      if (mine === seq.current) setBusy(false);
    }
  };

  // Keyboard users pressing "Load more" land on the first new card, not at the top of the page.
  useEffect(() => {
    const id = firstNew.current;
    if (!id) return;
    firstNew.current = null;
    gridRef.current?.querySelector<HTMLElement>(`a[data-pid="${id}"]`)?.focus({ preventScroll: true });
  }, [state.cards]);

  const hint =
    chip === 'drops' ? t.hint.drops(numbers) : chip === 'fast' ? t.hint.fast : chip === 'under' ? t.hint.under(underAmount) : chip === 'top' ? t.hint.top(numbers) : '';

  return (
    <section aria-labelledby="feed-title" className="flex flex-col gap-3" data-feed-chip={chip}>
      <div className="flex flex-col gap-1">
        <h2 id="feed-title" className="text-xl sm:text-2xl font-bold m-0">
          {t.heading}
        </h2>
        <p className="text-sm m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
          {t.sub}
        </p>
      </div>

      <div role="group" aria-label={t.group} className="feed-chips flex gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        {chips.map((c) => {
          const on = c.id === chip;
          return (
            <a
              key={c.id}
              href={feedHref(region, c.id)}
              rel="nofollow"
              aria-current={on ? 'true' : undefined}
              data-feed-chip={c.id}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                void select(c.id);
              }}
              className="shrink-0 whitespace-nowrap px-4 h-11 inline-flex items-center rounded-full text-sm font-semibold"
              style={{
                textDecoration: 'none',
                border: '1px solid var(--shopli-ink)',
                background: on ? 'var(--shopli-ink)' : '#fff',
                color: on ? 'var(--shopli-cream)' : 'var(--shopli-ink)',
              }}
            >
              {label(c.id)}
            </a>
          );
        })}
      </div>

      {hint && (
        <p className="text-sm m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
          {hint}
        </p>
      )}

      <div ref={gridRef} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5" aria-busy={busy}>
        {state.cards.map((c) => (
          <RailCard key={c.productId} c={c} region={region} sym={sym} rtl={rtl} rail="home_feed" buy />
        ))}
      </div>

      {state.cards.length === 0 && !busy && (
        <p className="m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
          {t.empty}
        </p>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      {failed && (
        <p className="m-0 text-sm" role="alert" style={{ color: 'var(--shopli-ink)' }}>
          {t.error}
        </p>
      )}

      {state.next != null && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={loadMore}
            disabled={busy}
            className="btn-primary h-12 px-6 text-base disabled:opacity-60"
          >
            {busy ? t.loading : failed === 'more' ? t.retry : t.loadMore}
          </button>
        </div>
      )}
    </section>
  );
}
