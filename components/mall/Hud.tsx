import { useEffect, useRef, type ReactNode } from 'react';
import { KINDS, ORDER } from './scene/flora';
import { STOCK, SYM, money } from './scene/stock';
import type { Kit } from './Scene';
import css from './mall.module.css';
import { useMall, type MallProduct, type SheetName } from './store';
import { label, verdict } from './words';

const find = (id: string) => (STOCK as MallProduct[]).find((d) => d.id === id)!;

/** The only way out of the mall: a product's own tracked link. */
function BuyLink({
  item,
  place,
  region,
  className,
  children,
  onClick,
}: {
  item: MallProduct;
  place: string;
  region: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <a
      href={item.buy}
      target="_blank"
      rel="sponsored nofollow noopener"
      className={className}
      onClick={onClick}
      data-cta={`mall_${place}`}
      data-product-id={item.id}
      data-product-title={item.name}
      data-price={item.price.toFixed(2)}
      data-currency={SYM}
      data-category={item.shop}
      data-region={region}
    >
      {children}
    </a>
  );
}

const Disclosure = () => (
  <p className={css.small}>Shopli earns a commission when you buy through these links, at no extra cost to you.</p>
);

function Sheet({ title, close, children }: { title?: string; close?: () => void; children: ReactNode }) {
  return (
    <section className={css.sheet} aria-live="polite">
      {title && (
        <div className={css.head}>
          <h2>{title}</h2>
          {close && (
            <button type="button" className={css.quiet} onClick={close} aria-label="Close">
              <Cross />
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
const Cross = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M2 2l12 12M14 2L2 14" stroke="#f3f1ea" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

const petals = (kind: string) => ({ background: `radial-gradient(circle at 40% 35%, ${KINDS[kind].css})` });

function PriceLine({ line, down }: { line: number[]; down: boolean }) {
  const lo = Math.min(...line);
  const hi = Math.max(...line);
  const at = (v: number, i: number) =>
    `${(6 + (i * 308) / (line.length - 1)).toFixed(1)},${(hi === lo ? 29 : 8 + ((hi - v) / (hi - lo)) * 42).toFixed(1)}`;
  return (
    <div>
      <svg
        className={css.line}
        viewBox="0 0 320 58"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Recorded prices from ${money(line[0])} to ${money(line[line.length - 1])}`}
      >
        <polyline
          points={line.map(at).join(' ')}
          fill="none"
          stroke={down ? '#9fd07a' : '#f3f1ea'}
          strokeWidth="3"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <p className={css.small}>The last {line.length} daily prices Shopli recorded</p>
    </div>
  );
}

function Held({ kit }: { kit: Kit }) {
  const held = useMall((s) => s.held)!;
  const inCart = useMall((s) => s.cart.includes(held.id));
  const d = find(held.id);
  const kind = held.flower ? KINDS[held.flower] : null;
  return (
    <Sheet>
      {kind && (
        <div className={css.flower}>
          <i style={petals(held.flower!)} />
          <p>
            <b>{kind.name}</b> {kind.why}
          </p>
        </div>
      )}
      <div>
        <span className={`${css.tag} ${css[d.tag]}`}>{label(d)}</span>
        <h2>{d.name}</h2>
      </div>
      <div className={css.price}>
        <span>{money(d.price)}</span>
        {d.usual && <s>{money(d.usual)}</s>}
      </div>
      {d.line && d.line.length > 4 && <PriceLine line={d.line} down={d.tag === 'drop'} />}
      <p className={d.tag === 'drop' ? css.good : undefined}>{verdict(d, money)}</p>
      <div className={css.two}>
        <button type="button" className={css.quiet} onClick={kit.play.putBack}>
          {kind ? 'Leave it' : 'Put it back'}
        </button>
        <button type="button" className={css.go} onClick={kit.play.addHeld}>
          {inCart ? 'Take out' : 'Add to basket'}
        </button>
      </div>
      <BuyLink item={d} place="held" region={kit.region} className={css.plain}>
        Open it on AliExpress
      </BuyLink>
    </Sheet>
  );
}

function Basket({ kit, close, checkout }: { kit: Kit; close: () => void; checkout: () => void }) {
  const cart = useMall((s) => s.cart);
  const budget = useMall((s) => s.budget);
  const sum = cart.reduce((n, id) => n + find(id).price, 0);
  const left = budget - sum;
  const scale = budget > 0 ? Math.min(100, (sum / budget) * 100) : 100;
  const most = kit.budgetMost;
  return (
    <Sheet title="Your basket" close={close}>
      <div>
        {cart.length === 0 && <p>Nothing here yet. Go to a shop and tap something.</p>}
        {cart.map((id) => {
          const d = find(id);
          return (
            <div className={css.row} key={id}>
              <img src={d.pic} alt="" />
              <span>{d.name}</span>
              <b>{money(d.price)}</b>
              <button type="button" onClick={() => kit.play.takeOut(id)} aria-label={`Take out ${d.name}`}>
                <Cross />
              </button>
            </div>
          );
        })}
      </div>
      <div>
        <label className={css.label} htmlFor="mall-budget">
          <span>Budget</span>
          <span>{left >= 0 ? `${money(left)} left of ${SYM}${budget}` : `${money(-left)} over ${SYM}${budget}`}</span>
        </label>
        <div className={left < 0 ? `${css.meter} ${css.over}` : css.meter}>
          <i style={{ width: `${scale}%` }} />
        </div>
        <input
          id="mall-budget"
          type="range"
          min={most / 20}
          max={most}
          step={most / 40}
          value={budget}
          onChange={(e) => {
            useMall.setState({ budget: Number(e.target.value) });
            kit.play.saveCart();
          }}
        />
      </div>
      <button type="button" className={css.go} disabled={!cart.length} onClick={checkout}>
        Take it to AliExpress
      </button>
    </Sheet>
  );
}

function Places({ kit, close, about }: { kit: Kit; close: () => void; about: () => void }) {
  const seen = useMall((s) => s.seen);
  const night = useMall((s) => s.night);
  const rain = useMall((s) => s.rain);
  const { play } = kit;
  const stops = new Set(play.STOPS.map((s: any) => s.key));
  const run = (f: () => void) => () => {
    close();
    f();
  };
  return (
    <Sheet title="Places" close={close}>
      <div>
        {play.shopsList().map((s: any) => (
          <button type="button" className={css.place} key={s.key} onClick={run(() => play.goShop(s.i))}>
            <i className={seen.includes(s.key) ? css.lit : css.unlit} />
            <span>
              {s.name}
              <small>{s.what}</small>
            </span>
            <span className={css.pics}>
              {s.goods.slice(0, 3).map((d: MallProduct) => (
                <img key={d.id} src={d.pic} alt="" />
              ))}
            </span>
          </button>
        ))}
        {play.PLACES.map((p: any) => (
          <button type="button" className={css.place} key={p.key} onClick={run(p.go)}>
            <i className={seen.includes(p.key) ? css.lit : stops.has(p.key) ? css.unlit : undefined} />
            <span>
              {p.name}
              <small>{p.what}</small>
            </span>
          </button>
        ))}
      </div>
      <div className={css.even}>
        <button type="button" className={css.quiet} onClick={run(() => play.setNight(night ? 0 : 1))}>
          {night ? 'Bring back the day' : 'Make it night'}
        </button>
        <button type="button" className={css.quiet} onClick={run(() => play.setRain(rain ? 0 : 1))}>
          {rain ? 'Stop the rain' : 'Let it rain'}
        </button>
      </div>
      <button type="button" className={css.quiet} onClick={about}>
        About this mall
      </button>
    </Sheet>
  );
}

function Flowers({ kit, close }: { kit: Kit; close: () => void }) {
  const garden = useMall((s) => s.garden);
  const cheaper = kit.flora.garden.some((g: any) => g.cheaper);
  const some = Object.keys(garden).length > 0;
  return (
    <Sheet title="Your flowers" close={close}>
      <p>
        {cheaper
          ? 'One of your flowers is glowing. What it held costs less now.'
          : some
            ? 'They grow by the pool and remember the price you saw. If it drops, they glow.'
            : 'Every flower you open grows by the pool and stays there for your next visit.'}
      </p>
      <div>
        {ORDER.map((k: string) => {
          const kind = KINDS[k];
          const n = garden[k] ?? 0;
          const today = k === 'ghost' || (STOCK as MallProduct[]).some(kind.has);
          return (
            <div className={n ? css.kind : `${css.kind} ${css.no}`} key={k}>
              <i style={n ? petals(k) : undefined} />
              <span>
                {kind.name}
                <small>{!today && kind.none ? kind.none : kind.means}</small>
              </span>
              <b className={css.small}>{n ? `${n} found` : ''}</b>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className={css.go}
        onClick={() => {
          close();
          kit.play.findBud();
        }}
      >
        Find a closed flower
      </button>
    </Sheet>
  );
}

function Finale({ kit, close }: { kit: Kit; close: () => void }) {
  return (
    <Sheet title="You lit the whole jungle" close={close}>
      <p>Every stop is awake now. These three stood out on the way.</p>
      <div>
        {kit.play.finds().map(({ d, why }: { d: MallProduct; why: string }) => (
          <button
            type="button"
            className={css.find}
            key={d.id}
            onClick={() => {
              close();
              kit.play.showItem(d.id);
            }}
          >
            <img src={d.pic} alt="" />
            <span>
              <small>{why}</small>
              {d.name}
            </span>
            <b>{money(d.price)}</b>
          </button>
        ))}
      </div>
      <button type="button" className={css.quiet} onClick={close}>
        Look around
      </button>
    </Sheet>
  );
}

function About({ kit, close }: { kit: Kit; close: () => void }) {
  return (
    <Sheet title="About this mall" close={close}>
      <p>Photos, names, prices and orders are real. They come from Shopli’s daily records, last updated {kit.asOf}.</p>
      <p>
        Each shop is a group we made from products on AliExpress. A product gets a place when it sells at least ten a
        day, when its sales are at least twice its usual, or when it costs less than usual.
      </p>
      <p>The other shoppers are characters, not real people. They stop most at what sells most.</p>
      <p>
        Where the closed flowers hang changes with every visit. What each kind means does not: a flower only opens on a
        product that fits its rule.
      </p>
      <p>
        When you buy through a link here, Shopli may earn a commission at no extra cost to you. Shopli is independent
        and not run or endorsed by AliExpress.
      </p>
      <p className={css.small}>The shoppers are Microsoft Rocketbox avatars, used under the MIT licence.</p>
    </Sheet>
  );
}

/** The way to AliExpress, one item at a time: no link can fill a cart there in one go. */
function Belt({
  kit,
  queue,
  at,
  opened,
  open,
  next,
  quit,
}: {
  kit: Kit;
  queue: string[];
  at: number;
  opened: boolean;
  open: () => void;
  next: () => void;
  quit: () => void;
}) {
  const n = queue.length;
  const total = queue.reduce((sum, id) => sum + find(id).price, 0);
  const d = find(queue[Math.min(at, n - 1)]);
  const steps = (
    <div className={css.steps}>
      {queue.map((id, i) => (
        <i key={id} className={i < at ? css.on : undefined} />
      ))}
    </div>
  );
  if (at >= n)
    return (
      <Sheet>
        {steps}
        <h2>Everything has gone through</h2>
        <p>
          What you added is waiting in your AliExpress cart, about {money(total)} before shipping and tax. Open
          AliExpress, tap the cart and pay once.
        </p>
        <BuyLink item={d} place="belt" region={kit.region} className={css.go}>
          Open AliExpress
        </BuyLink>
        <button type="button" className={css.quiet} onClick={quit}>
          Back to the mall
        </button>
        <Disclosure />
      </Sheet>
    );
  return (
    <Sheet>
      {steps}
      <img className={css.big} src={d.pic} alt="" />
      <h2>
        {at + 1} of {n}: {d.name}
      </h2>
      <p>
        {opened
          ? 'Is it in your cart there? Then go on to the next one.'
          : at
            ? 'Open it and press Add to cart, then come back.'
            : 'Each item goes into your AliExpress cart one at a time. Open it, press Add to cart, and come back. You pay once at the end.'}
      </p>
      <BuyLink item={d} place="belt" region={kit.region} className={opened ? css.quiet : css.go} onClick={open}>
        {opened ? 'Open it again' : `Open on AliExpress, ${money(d.price)}`}
      </BuyLink>
      <div className={css.even}>
        <button type="button" className={css.quiet} onClick={quit}>
          Back to the mall
        </button>
        <button type="button" className={opened ? css.go : css.quiet} onClick={next}>
          Added it, next
        </button>
      </div>
      <Disclosure />
    </Sheet>
  );
}

/** Walks and turns under the left thumb. */
function Stick({ kit }: { kit: Kit }) {
  const knob = useRef<HTMLElement>(null);
  const { joy } = kit.play;
  const at = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - b.left - b.width / 2) / 44;
    const y = (e.clientY - b.top - b.height / 2) / 44;
    const l = Math.max(1, Math.hypot(x, y));
    joy.x = Math.abs(x / l) < 0.14 ? 0 : x / l;
    joy.y = y / l;
    if (knob.current) knob.current.style.transform = `translate(${(x / l) * 34}px, ${(y / l) * 34}px)`;
  };
  const off = () => {
    Object.assign(joy, { on: false, x: 0, y: 0 });
    if (knob.current) knob.current.style.transform = '';
  };
  useEffect(() => off, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div
      className={css.stick}
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        joy.on = true;
        at(e);
        kit.play.hush();
      }}
      onPointerMove={(e) => joy.on && at(e)}
      onPointerUp={off}
      onPointerCancel={off}
      onLostPointerCapture={off}
    >
      <i ref={knob as any} />
    </div>
  );
}

function Next({ kit }: { kit: Kit }) {
  const next = useMall((s) => s.next);
  const seen = useMall((s) => s.seen.length);
  const all = kit.play.STOPS.length;
  const turn = 2 * Math.PI * 15;
  return (
    <button type="button" className={css.next} onClick={kit.play.goNext}>
      <svg width="38" height="38" viewBox="0 0 38 38" role="img" aria-label={`${seen} of ${all} stops lit`}>
        <circle cx="19" cy="19" r="15" fill="none" stroke="#3a4541" strokeWidth="4" />
        <circle
          cx="19"
          cy="19"
          r="15"
          fill="none"
          stroke="#f4b45f"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${(seen / all) * turn} ${turn}`}
          transform="rotate(-90 19 19)"
        />
        <text x="19" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f3f1ea">
          {seen}
        </text>
      </svg>
      <span>
        <small>{next ? 'Next stop' : 'All lit'}</small>
        {next ? next.name : 'Find a flower'}
      </span>
    </button>
  );
}

export default function Hud({
  kit,
  belt,
}: {
  kit: Kit;
  belt: {
    queue: string[];
    at: number;
    opened: boolean;
    start: () => void;
    open: () => void;
    next: () => void;
    quit: () => void;
  };
}) {
  const { mode, sheet, note, cart, garden, sound } = useMall();
  const { play } = kit;
  const show = (s: SheetName | null) => useMall.setState({ sheet: s });
  const close = () => show(null);
  const free = !sheet && (mode === 'walk' || mode === 'sky' || mode === 'sit');
  const sum = cart.reduce((n, id) => n + find(id).price, 0);
  return (
    <>
      {free && (
        <div className={css.top}>
          <button type="button" onClick={() => show('places')}>
            Places
          </button>
          <button type="button" onClick={() => show('flowers')}>
            Flowers {Object.keys(garden).length}/{ORDER.length}
          </button>
          <button type="button" aria-pressed={sound} onClick={play.toggleSound}>
            {sound ? 'Sound off' : 'Sound on'}
          </button>
        </div>
      )}
      {note && (
        <div className={mode === 'held' ? `${css.note} ${css.high}` : css.note} role="status">
          <span>{note.text}</span>
          {note.button && (
            <button
              type="button"
              className={css.quiet}
              onClick={() => {
                play.hush();
                note.run?.();
              }}
            >
              {note.button}
            </button>
          )}
        </div>
      )}
      {free && mode === 'walk' && <Stick kit={kit} />}
      {free && (
        <div className={css.dock}>
          {mode === 'sky' && (
            <button type="button" className={css.go} onClick={play.glideDown}>
              Glide down
            </button>
          )}
          {mode === 'sit' && (
            <button type="button" className={css.go} onClick={play.leaveSpot}>
              Stand up
            </button>
          )}
          <Next kit={kit} />
          <button
            type="button"
            className={cart.length ? `${css.pay} ${css.go}` : css.pay}
            onClick={() => show('basket')}
          >
            <span>{cart.length ? `${cart.length} item${cart.length > 1 ? 's' : ''}` : 'Basket'}</span>
            <b>{money(sum)}</b>
          </button>
        </div>
      )}
      {mode === 'held' && <Held kit={kit} />}
      {mode === 'gift' && (
        <Sheet>
          <div className={css.flower}>
            <i style={petals('ghost')} />
            <p>
              <b>Ghost orchid</b> A rare one, and it holds no product at all.
            </p>
          </div>
          <h2>Its fireflies follow you until you leave, and every closed flower near you glows brighter.</h2>
          <button type="button" className={css.go} onClick={play.closeGift}>
            Walk on
          </button>
        </Sheet>
      )}
      {mode === 'belt' && <Belt kit={kit} {...belt} />}
      {sheet === 'basket' && <Basket kit={kit} close={close} checkout={belt.start} />}
      {sheet === 'places' && <Places kit={kit} close={close} about={() => show('about')} />}
      {sheet === 'flowers' && <Flowers kit={kit} close={close} />}
      {sheet === 'finale' && <Finale kit={kit} close={close} />}
      {sheet === 'about' && <About kit={kit} close={close} />}
    </>
  );
}
