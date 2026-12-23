import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from './icons';
import {
  applyDislikes,
  deckCopy,
  deckHistory,
  deckSpanDays,
  mixDeck,
  skipSimilar,
  type DeckCard,
} from '../lib/deck';
import { sparklineSegments } from '../lib/verdict';
import { buyCopy } from '../lib/buy-copy';
import { cdnImage } from '../lib/img';
import { railBuyHref } from '../lib/out-link';
import { isInWishlist, syncAdd } from '../lib/useWishlist';
import { markNotForMe, readNotForMe } from '../lib/recently-viewed';
import { trackDeck, trackWishlistAdd, type DeckEvent } from '../lib/analytics';

/**
 * One deal at a time. Cards come from the server already built (lib/deck-build.ts);
 * this file only decides the order (a per-session shuffle), takes the swipes,
 * buttons and keys, and reports each action. It lives in the route's own chunk:
 * nothing on the other pages imports it.
 */

type Input = 'button' | 'swipe' | 'key';
type Act = 'next' | 'save' | 'skip';

const SEED_KEY = 'shopli_deck_seed';
const SEEN_KEY = (region: string) => `shopli_deck_seen_${region}`;
/** Pixels of horizontal travel (or a quick flick) that count as a swipe. */
const SWIPE_PX = 72;
const FLICK_PX_PER_MS = 0.5;
const FLY_MS = 180;

function storage<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function remember(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the deck still works, it just reshuffles on reload */
  }
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function DealDeck({
  region,
  lang,
  rtl,
  currencySymbol,
  currency,
  cards,
}: {
  region: string;
  lang: string;
  rtl: boolean;
  currencySymbol: string;
  currency: string;
  cards: DeckCard[];
}) {
  const t = deckCopy(lang);
  const buy = buyCopy(lang);
  const [queue, setQueue] = useState<DeckCard[] | null>(null);
  const [shown, setShown] = useState(0);
  const [seed, setSeed] = useState(0);
  const [toast, setToast] = useState<{ text: string; link?: boolean } | null>(null);
  const [savedNow, setSavedNow] = useState(false);
  const faceRef = useRef<HTMLDivElement>(null);
  const keepRef = useRef<HTMLSpanElement>(null);
  const nextRef = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);
  const opened = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  // Swipe toward the start edge moves on (left in LTR, right in RTL); the other way saves.
  const nextDir = rtl ? 1 : -1;

  const start = useCallback(
    (seedValue: number) => {
      const seen = new Set(storage<string[]>(SEEN_KEY(region), []));
      let order = applyDislikes(mixDeck(cards, seedValue), readNotForMe(region));
      const fresh = order.filter((c) => !seen.has(c.id));
      if (fresh.length) order = fresh;
      else remember(SEEN_KEY(region), []);
      setSeed(seedValue);
      setShown(0);
      setQueue(order);
    },
    [cards, region]
  );

  // Client only: the shuffle needs a per-session seed, so the server renders the shell.
  useEffect(() => {
    let s = storage<number | null>(SEED_KEY, null);
    if (typeof s !== 'number') {
      s = Math.floor(Math.random() * 2 ** 31);
      remember(SEED_KEY, s);
    }
    start(s);
  }, [start]);

  useEffect(() => {
    if (!queue || opened.current) return;
    opened.current = true;
    trackDeck('deck_open', { region, pool_size: cards.length });
  }, [queue, region, cards.length]);

  const card = queue?.[0] ?? null;
  const upcoming = queue?.[1] ?? null;

  useEffect(() => {
    setSavedNow(card ? isInWishlist(card.id) : false);
  }, [card]);

  // Only the next photo is fetched ahead, with the exact URL it will render.
  useEffect(() => {
    if (!upcoming) return;
    const img = new Image();
    img.src = cdnImage(upcoming.imageUrl, 640);
  }, [upcoming]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const say = (text: string, link = false) => {
    clearTimeout(toastTimer.current);
    setToast({ text, link });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  };

  const act = useCallback(
    (kind: Act, input: Input) => {
      if (!card || !queue) return;
      const event: DeckEvent = kind === 'next' ? 'card_next' : kind === 'save' ? 'card_save' : 'card_not_for_me';
      trackDeck(event, {
        region,
        product_id: card.id,
        chip: card.chip.kind,
        position: shown + 1,
        input,
        category: card.category || undefined,
        price: card.price,
        currency,
      });

      let rest = queue.slice(1);
      if (kind === 'save') {
        if (!isInWishlist(card.id)) {
          syncAdd({
            id: card.id,
            title: card.title,
            price: card.price,
            currency,
            imageUrl: card.imageUrl,
            affiliateLink: railBuyHref(card.id, region),
            rating: card.rating,
            volume: card.volume,
          });
          trackWishlistAdd({ product_id: card.id, source: 'deck', region });
        }
        say(t.saved, true);
      } else if (kind === 'skip') {
        markNotForMe(region, card.id, card.category);
        rest = skipSimilar(rest, card);
        say(t.skipped);
      }
      const seen = storage<string[]>(SEEN_KEY(region), []);
      remember(SEEN_KEY(region), [...seen, card.id].slice(-400));
      setShown((n) => n + 1);
      setQueue(rest);
    },
    [card, queue, region, shown, currency, t.saved, t.skipped]
  );

  // Buttons and keys: a short slide when motion is welcome, an instant swap when it is not.
  const flyThen = useCallback(
    (kind: Act, input: Input) => {
      if (busy.current) return;
      const face = faceRef.current;
      if (!face || reducedMotion() || input === 'swipe') {
        act(kind, input);
        return;
      }
      busy.current = true;
      const dir = kind === 'next' ? nextDir : kind === 'save' ? -nextDir : 0;
      face.style.transition = `transform ${FLY_MS}ms ease-in, opacity ${FLY_MS}ms ease-in`;
      face.style.transform = dir ? `translateX(${dir * 110}%) rotate(${dir * 8}deg)` : 'translateY(14%) scale(0.96)';
      face.style.opacity = '0';
      setTimeout(() => {
        busy.current = false;
        face.style.transition = 'none';
        face.style.transform = '';
        face.style.opacity = '';
        act(kind, input);
      }, FLY_MS);
    },
    [act, nextDir]
  );

  // Keyboard: the arrow that points the way the deck moves is Next, the other one Save.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
      const back = rtl ? 'ArrowRight' : 'ArrowLeft';
      let kind: Act | null = null;
      if (e.key === forward || e.key === 'n' || e.key === 'N') kind = 'next';
      else if (e.key === back || e.key === 's' || e.key === 'S') kind = 'save';
      else if (e.key === 'x' || e.key === 'X') kind = 'skip';
      if (!kind) return;
      e.preventDefault();
      flyThen(kind, 'key');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flyThen, rtl]);

  // Swipe: the face follows the finger; past the threshold (or a quick flick) it commits.
  const drag = useRef<{ x: number; y: number; t: number; id: number; on: boolean } | null>(null);
  const stamps = (dx: number) => {
    const p = Math.min(1, Math.abs(dx) / SWIPE_PX);
    const toNext = Math.sign(dx) === nextDir;
    if (nextRef.current) nextRef.current.style.opacity = dx && toNext ? String(p) : '0';
    if (keepRef.current) keepRef.current.style.opacity = dx && !toNext ? String(p) : '0';
  };
  const reset = (animate: boolean) => {
    const face = faceRef.current;
    if (!face) return;
    face.style.transition = animate && !reducedMotion() ? 'transform 160ms ease-out' : 'none';
    face.style.transform = '';
    stamps(0);
  };
  const onDown = (e: React.PointerEvent) => {
    if (busy.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, on: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const face = faceRef.current;
    if (!d || !face || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.on = true;
      face.setPointerCapture?.(e.pointerId);
      face.style.transition = 'none';
    }
    face.style.transform = reducedMotion() ? `translateX(${dx}px)` : `translateX(${dx}px) rotate(${dx / 24}deg)`;
    stamps(dx);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.on) return;
    const dx = e.clientX - d.x;
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - d.t);
    if (Math.abs(dx) < SWIPE_PX && speed < FLICK_PX_PER_MS) return reset(true);
    const kind: Act = Math.sign(dx) === nextDir ? 'next' : 'save';
    const face = faceRef.current;
    const finish = () => {
      if (face) {
        face.style.transition = 'none';
        face.style.transform = '';
        face.style.opacity = '';
      }
      stamps(0);
      busy.current = false;
      act(kind, 'swipe');
    };
    if (!face || reducedMotion()) return finish();
    busy.current = true;
    face.style.transition = `transform ${FLY_MS}ms ease-in, opacity ${FLY_MS}ms ease-in`;
    face.style.transform = `translateX(${Math.sign(dx) * 110}%) rotate(${Math.sign(dx) * 8}deg)`;
    face.style.opacity = '0';
    setTimeout(finish, FLY_MS);
  };

  const spark = useMemo(() => {
    if (!card || !card.hist.length) return null;
    const points = deckHistory(card);
    const { solid, gaps } = sparklineSegments(points, card.price, 320, 56);
    if (!solid.length) return null;
    const prices = points.map((p) => p.price);
    return { solid, gaps, lo: Math.min(...prices, card.price), hi: Math.max(...prices, card.price), days: deckSpanDays(card) };
  }, [card]);

  const fmt = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const arrow = (dir: 'next' | 'save') => (dir === 'next' ? (rtl ? '←' : '→') : rtl ? '→' : '←');

  // ---------------------------------------------------------------- states
  if (!queue) {
    return (
      <div className="deck-shell" role="status" aria-live="polite">
        <p className="m-0 text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>{t.loading}</p>
      </div>
    );
  }

  if (!cards.length) {
    return (
      <div className="deck-shell text-center">
        <h2 className="text-xl font-bold m-0">{t.emptyTitle}</h2>
        <p className="m-0 text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>{t.emptyBody}</p>
        <Link href={`/${region}/trending`} className="btn-primary text-sm">{t.seeTrending}</Link>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="deck-shell text-center">
        <h2 className="text-xl font-bold m-0">{t.endTitle}</h2>
        <p className="m-0 text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>{t.endBody}</p>
        <div className="flex flex-col gap-2 w-full max-w-xs">
          <button
            type="button"
            className="btn-primary text-sm"
            onClick={() => {
              const s = Math.floor(Math.random() * 2 ** 31);
              remember(SEED_KEY, s);
              remember(SEEN_KEY(region), []);
              start(s);
            }}
          >
            {t.again}
          </button>
          <Link href={`/${region}/trending`} className="btn-secondary text-sm">{t.seeTrending}</Link>
          <Link href={`/${region}/wishlist`} className="btn-secondary text-sm">{t.seeWishlist}</Link>
        </div>
      </div>
    );
  }

  const total = shown + queue.length;
  const chipText = t.chip[card.chip.kind](card.chip.value);
  const isDrop = card.chip.kind === 'drop';

  return (
    <section className="deck-shell" aria-label={t.h1} data-seed={seed}>
      <p className="m-0 text-xs flex items-center justify-between w-full" style={{ color: 'var(--shopli-warm-gray)' }}>
        <span>{t.position(shown + 1, total)}</span>
        <span className="hidden md:inline">{t.keys(arrow('next'), arrow('save'))}</span>
      </p>

      <article
        key={card.id}
        className="deck-card w-full"
        data-product-id={card.id}
        data-product-title={card.title}
        data-category={card.category || undefined}
        data-price={card.price}
        data-currency={currency}
        data-region={region}
        data-position={shown + 1}
      >
        <div
          ref={faceRef}
          className="deck-face"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            drag.current = null;
            reset(true);
          }}
        >
          <span ref={keepRef} className="deck-stamp deck-stamp-save" aria-hidden>{t.save}</span>
          <span ref={nextRef} className="deck-stamp deck-stamp-next" aria-hidden>{t.next}</span>

          <div className="deck-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cdnImage(card.imageUrl, 640)}
              alt={card.title}
              width={640}
              height={640}
              decoding="async"
              fetchPriority="high"
              draggable={false}
            />
          </div>

          <div className="deck-body">
            <span
              className="deck-chip"
              style={isDrop ? { background: 'var(--shopli-drop-bg)', color: 'var(--shopli-drop)', borderColor: 'var(--shopli-drop)' } : undefined}
            >
              {chipText}
            </span>
            <h2 className="deck-title">{card.title}</h2>
            <p className="deck-price" dir="ltr">{fmt(card.price)}</p>
            {spark && (
              <figure className="m-0">
                <svg
                  viewBox="0 0 320 56"
                  className="w-full h-12 block"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`${t.line(spark.days)}: ${fmt(spark.lo)} – ${fmt(spark.hi)}`}
                  style={{ transform: rtl ? 'scaleX(-1)' : undefined }}
                >
                  {spark.gaps.map((g) => (
                    <polyline key={g} fill="none" stroke="#9A9184" strokeWidth="2" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" points={g} />
                  ))}
                  {spark.solid.map((s) => (
                    <polyline key={s} fill="none" stroke="#141414" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={s} />
                  ))}
                </svg>
                <figcaption className="text-xs" style={{ color: '#5C554C' }}>
                  {t.line(spark.days)}. {t.lineNote}.
                </figcaption>
              </figure>
            )}
          </div>
        </div>

        <div className="deck-actions">
          <button type="button" className="deck-btn deck-btn-skip" onClick={() => flyThen('skip', 'button')}>
            <Icon name="close" size={18} />
            <span>{t.notForMe}</span>
          </button>
          <button type="button" className="deck-btn" aria-pressed={savedNow} onClick={() => flyThen('save', 'button')}>
            <Icon name="heart" size={18} />
            <span>{savedNow ? t.saved : t.save}</span>
          </button>
          <button type="button" className="deck-btn deck-btn-next" onClick={() => flyThen('next', 'button')}>
            <span>{t.next}</span>
            <Icon name={rtl ? 'arrow-left' : 'arrow-right'} size={18} />
          </button>
        </div>

        <a
          href={railBuyHref(card.id, region)}
          target="_blank"
          rel="nofollow sponsored noopener noreferrer"
          data-cta="deck"
          className="btn-primary deck-buy"
          onClick={() =>
            trackDeck('card_buy_click', {
              region,
              product_id: card.id,
              chip: card.chip.kind,
              position: shown + 1,
              input: 'button',
              category: card.category || undefined,
              price: card.price,
              currency,
            })
          }
        >
          {buy.cta}
        </a>
        <p className="m-0 text-xs text-center" style={{ color: 'var(--shopli-warm-gray)' }}>{buy.note}</p>
        <Link
          href={`/${region}/product/${card.id}`}
          className="text-sm font-semibold text-center underline underline-offset-2"
          style={{ color: 'var(--shopli-ink)' }}
        >
          {t.details}
        </Link>
        <p className="m-0 text-xs text-center md:hidden" style={{ color: 'var(--shopli-warm-gray)' }}>{t.swipe}</p>
      </article>

      <div role="status" aria-live="polite" className="deck-toast" data-on={toast ? 'true' : 'false'}>
        {toast && (
          <>
            <span>{toast.text}</span>
            {toast.link && (
              <Link href={`/${region}/wishlist`} className="underline font-semibold">{t.seeWishlist}</Link>
            )}
          </>
        )}
      </div>

      <style jsx global>{`
        .deck-shell {
          min-height: calc(100dvh - 4rem);
          width: 100%;
          max-width: 28rem;
          margin: 0 auto;
          padding: 0.75rem 1rem 1.5rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
        }
        .deck-card { display: flex; flex-direction: column; gap: 0.75rem; }
        .deck-face {
          position: relative;
          background: #fff;
          border: 1px solid var(--shopli-ink);
          border-radius: 1.5rem;
          box-shadow: 4px 4px 0 var(--shopli-ink);
          overflow: hidden;
          touch-action: pan-y;
          user-select: none;
          -webkit-user-select: none;
          will-change: transform;
          cursor: grab;
        }
        .deck-photo { background: #fff; display: flex; justify-content: center; }
        .deck-photo img {
          display: block;
          width: 100%;
          height: auto;
          max-height: 36dvh;
          aspect-ratio: 1 / 1;
          object-fit: contain;
          pointer-events: none;
        }
        .deck-body { padding: 0.75rem 1rem 1rem; display: flex; flex-direction: column; gap: 0.4rem; }
        .deck-chip {
          align-self: flex-start;
          font-size: 0.8125rem;
          font-weight: 700;
          padding: 0.2rem 0.65rem;
          border-radius: 999px;
          border: 1px solid var(--shopli-line-strong);
          background: var(--shopli-cream);
        }
        .deck-title {
          margin: 0;
          font-size: 1rem;
          line-height: 1.3;
          font-weight: 600;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .deck-price { margin: 0; font-size: 1.75rem; font-weight: 800; line-height: 1.1; text-align: start; }
        .deck-actions { display: grid; grid-template-columns: 1fr 1fr 1.2fr; gap: 0.5rem; }
        .deck-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          min-height: 48px;
          padding: 0 0.5rem;
          font-size: 0.875rem;
          font-weight: 700;
          background: #fff;
          color: var(--shopli-ink);
          border: 1px solid var(--shopli-ink);
          border-radius: 0.9rem;
        }
        .deck-btn[aria-pressed='true'] { background: var(--shopli-drop-bg); }
        .deck-btn-next { background: var(--shopli-ink); color: #fff; }
        .deck-btn:focus-visible, .deck-buy:focus-visible { outline: 3px solid var(--shopli-orange); outline-offset: 2px; }
        .deck-buy { min-height: 52px; display: inline-flex; align-items: center; justify-content: center; text-align: center; }
        .deck-stamp {
          position: absolute;
          top: 0.75rem;
          z-index: 2;
          opacity: 0;
          padding: 0.2rem 0.7rem;
          font-weight: 800;
          font-size: 1rem;
          border-radius: 0.6rem;
          border: 2px solid currentColor;
          background: rgba(255, 255, 255, 0.92);
          pointer-events: none;
        }
        .deck-stamp-save { inset-inline-start: 0.75rem; color: var(--shopli-drop); }
        .deck-stamp-next { inset-inline-end: 0.75rem; color: var(--shopli-ink); }
        .deck-toast {
          position: fixed;
          inset-inline: 0;
          bottom: 1rem;
          margin: 0 auto;
          width: fit-content;
          max-width: calc(100vw - 2rem);
          display: flex;
          gap: 0.75rem;
          padding: 0.6rem 1rem;
          font-size: 0.875rem;
          background: var(--shopli-ink);
          color: #fff;
          border-radius: 999px;
          opacity: 0;
          pointer-events: none;
          z-index: 40;
        }
        .deck-toast[data-on='true'] { opacity: 1; pointer-events: auto; }
        .deck-toast a { color: #fff; }
        @media (prefers-reduced-motion: no-preference) {
          .deck-card { animation: deck-in 200ms ease-out; }
          .deck-toast { transition: opacity 160ms; }
          @keyframes deck-in { from { opacity: 0; transform: translateY(10px) scale(0.985); } to { opacity: 1; transform: none; } }
        }
        .deck-btn span { white-space: nowrap; }
        @media (max-width: 420px) {
          .deck-btn { font-size: 0.78rem; gap: 0.25rem; padding: 0 0.35rem; }
          .deck-actions { gap: 0.4rem; }
        }
        @media (max-width: 340px) {
          .deck-btn { font-size: 0.72rem; }
          .deck-btn-skip svg { display: none; }
        }
        @media (max-height: 700px) {
          .deck-photo img { max-height: 30dvh; }
        }
        @media (min-width: 1024px) {
          .deck-shell { max-width: 34rem; padding-top: 1.25rem; }
        }
      `}</style>
    </section>
  );
}
