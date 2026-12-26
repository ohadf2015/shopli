import { useEffect, useState } from 'react';
import type { IconName } from './icons';
import { ICONS } from './icons';
import css from './mall.module.css';
import { BuyLink, Disclosure, find, Icon, Round, Sheet } from './parts';
import { SECRETS } from './play';
import Held from './Product';
import { ORDER } from './scene/flora';
import { SYM, money } from './scene/stock';
import type { Kit } from './Scene';
import { useMall, type MallProduct, type SheetName } from './store';
import { label } from './words';

const shopIcon = (id: string): IconName => (id in ICONS ? (id as IconName) : 'store');

function Basket({ kit, close, checkout }: { kit: Kit; close: () => void; checkout: () => void }) {
  const cart = useMall((s) => s.cart);
  const budget = useMall((s) => s.budget);
  const sum = cart.reduce((n, id) => n + find(id).price, 0);
  const left = budget - sum;
  const scale = budget > 0 ? Math.min(100, (sum / budget) * 100) : 100;
  const most = kit.budgetMost;
  if (!cart.length)
    return (
      <Sheet title="Your basket" close={close}>
        <p>Nothing in it yet. Tap a product in any shop, then Add to basket.</p>
      </Sheet>
    );
  return (
    <Sheet title="Your basket" close={close}>
      <div>
        {cart.map((id) => {
          const d = find(id);
          return (
            <div className={css.row} key={id}>
              <img src={d.pic} alt="" />
              <span>{d.name}</span>
              <b>{money(d.price)}</b>
              <Round icon="bin" name={`Take out ${d.name}`} onClick={() => kit.play.takeOut(id)} className={css.bare} />
            </div>
          );
        })}
      </div>
      <div>
        <label className={css.label} htmlFor="mall-budget">
          <span>
            Budget {SYM}
            {budget}
          </span>
          <span>{left >= 0 ? `${money(left)} left` : `${money(-left)} over`}</span>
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
      <button type="button" className={css.go} onClick={checkout}>
        Take it to AliExpress, {money(sum)}
      </button>
    </Sheet>
  );
}

const Switch = ({ icon, name, on, flip }: { icon: IconName; name: string; on: boolean; flip: () => void }) => (
  <button type="button" className={css.switch} aria-pressed={on} onClick={flip}>
    <Icon name={icon} />
    {name}
  </button>
);

function Plan({ kit, close, about }: { kit: Kit; close: () => void; about: () => void }) {
  const { seen, night, rain, easy, garden } = useMall();
  const { play } = kit;
  const run = (f: () => void) => () => {
    close();
    f();
  };
  const found = SECRETS.filter((s) => seen.includes(s.key));
  const kinds = Object.keys(garden).length;
  return (
    <Sheet title="Where to?" close={close}>
      <div className={css.shops}>
        {play.shopsList().map((s: any) => (
          <button type="button" key={s.key} onClick={run(() => play.goShop(s.i))}>
            <i>
              <Icon name={shopIcon(s.id)} size={26} />
            </i>
            <span>
              {s.name}
              <small>{s.what}</small>
            </span>
          </button>
        ))}
      </div>
      <div className={css.switches}>
        <Switch icon="moon" name="Night" on={night} flip={() => play.setNight(night ? 0 : 1)} />
        <Switch icon="rain" name="Rain" on={rain} flip={() => play.setRain(rain ? 0 : 1)} />
        <Switch icon="guide" name="Guide me" on={easy} flip={() => play.setEasy(!easy)} />
      </div>
      <div className={css.secrets}>
        <h3>
          {found.length} of {SECRETS.length} secrets found
        </h3>
        <div aria-hidden="true">
          {SECRETS.map((s) => (
            <i key={s.key} className={seen.includes(s.key) ? css.on : undefined}>
              <Icon name="star" size={20} />
            </i>
          ))}
        </div>
        <p className={css.small}>
          {found.length
            ? `${found.map((s) => s.name).join('. ')}.${kinds ? ` ${kinds} of ${ORDER.length} kinds of flower grow by the pool.` : ''}`
            : 'They are hidden around the jungle, off the way to the shops.'}
        </p>
      </div>
      <button type="button" className={css.plain} onClick={about}>
        About this mall
      </button>
    </Sheet>
  );
}

function Finale({ kit, close }: { kit: Kit; close: () => void }) {
  return (
    <Sheet title="You found every secret" close={close}>
      <p>Your reward: what stands out most in the shops today.</p>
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
      <Sheet title="Everything has gone through" close={quit}>
        {steps}
        <p>
          What you added is waiting in your AliExpress cart, about {money(total)} before shipping and tax. Open
          AliExpress, tap the cart and pay once.
        </p>
        <BuyLink item={d} place="belt" region={kit.region} className={css.go}>
          Open AliExpress
          <Icon name="out" size={20} />
        </BuyLink>
        <Disclosure />
      </Sheet>
    );
  return (
    <Sheet title={`${at + 1} of ${n}: ${d.name}`} close={quit}>
      {steps}
      <img className={css.big} src={d.pic} alt="" />
      <p>
        {opened
          ? 'Is it in your cart there? Then go on to the next one.'
          : at
            ? 'Open it and press Add to cart, then come back.'
            : 'Each item goes into your AliExpress cart one at a time. Open it, press Add to cart, and come back. You pay once at the end.'}
      </p>
      <BuyLink item={d} place="belt" region={kit.region} className={opened ? css.quiet : css.go} onClick={open}>
        {opened ? 'Open it again' : `Open on AliExpress, ${money(d.price)}`}
        <Icon name="out" size={20} />
      </BuyLink>
      <button type="button" className={opened ? css.go : css.quiet} onClick={next}>
        <Icon name="check" size={20} />
        Added it, next
      </button>
      <Disclosure />
    </Sheet>
  );
}

/** Shows where the left thumb walks. The scene moves it: the whole lower left corner is the stick. */
const Stick = ({ kit }: { kit: Kit }) => (
  <div
    className={css.stick}
    aria-hidden="true"
    ref={(el) => {
      kit.stick = el;
    }}
  >
    <i />
  </div>
);

/** The first steps: which hand does what. It goes away as soon as you walk. */
function Hint({ kit }: { kit: Kit }) {
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches || kit.small);
  return (
    <div className={touch ? css.hint : `${css.hint} ${css.keys}`} role="status">
      <span>{touch ? 'Slide here to walk' : 'Walk with the arrow keys or W, A, S and D'}</span>
      <span>{touch ? 'Swipe here to look around' : 'Drag to look around, and tap a shop or product to go to it'}</span>
    </div>
  );
}

/** The product in front at the table you stand at, with the next one a tap or a swipe away. */
function Shelf({ kit, id }: { kit: Kit; id: string }) {
  const d = find(id);
  const easy = useMall((s) => s.easy);
  return (
    <div className={easy ? `${css.shelf} ${css.low}` : css.shelf}>
      <Round icon="back" name="Previous product" onClick={() => kit.play.nextItem(-1)} className={css.flat} />
      <button type="button" className={css.what} onClick={kit.play.pickFront}>
        <span>{d.name}</span>
        <small>
          <b>{money(d.price)}</b>
          <em className={css[d.tag]}>{label(d)}</em>
        </small>
      </button>
      <Round icon="next" name="Next product" onClick={() => kit.play.nextItem(1)} className={css.flat} />
    </div>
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
  const { mode, sheet, note, cart, sound, easy, front, hint } = useMall();
  const { play } = kit;
  const show = (s: SheetName | null) => useMall.setState({ sheet: s });
  const close = () => show(null);
  const free = !sheet && (mode === 'walk' || mode === 'sky' || mode === 'sit');
  const sum = cart.reduce((n, id) => n + find(id).price, 0);
  // the basket answers when something lands in it
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (cart.length) setBump((n) => n + 1);
  }, [cart.length]);
  return (
    <>
      {free && (
        <div className={css.top}>
          <Round icon="map" name="Shops and map" onClick={() => show('map')} />
          <Round icon={sound ? 'sound' : 'mute'} name="Sound" on={sound} onClick={play.toggleSound} />
        </div>
      )}
      {note && mode !== 'held' && !sheet && (
        <div className={css.note} role="status">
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
      {free && mode === 'walk' && !easy && <Stick kit={kit} />}
      {free && mode === 'walk' && hint && !easy && <Hint kit={kit} />}
      {free && mode === 'walk' && front && <Shelf kit={kit} id={front} />}
      {free && mode === 'walk' && easy && (
        <div className={css.shopby}>
          <Round icon="back" name="Previous shop" onClick={() => play.nextShop(-1)} />
          <button type="button" onClick={() => play.nextShop(1)}>
            Next shop
            <Icon name="next" />
          </button>
        </div>
      )}
      {free && (
        <div className={css.dock}>
          {mode === 'sky' && (
            <button type="button" className={css.go} onClick={play.glideDown}>
              <Icon name="down" />
              Glide down
            </button>
          )}
          {mode === 'sit' && (
            <button type="button" className={css.go} onClick={play.leaveSpot}>
              <Icon name="up" />
              Stand up
            </button>
          )}
          <button
            key={bump}
            type="button"
            className={cart.length ? `${css.bag} ${css.full}` : css.bag}
            onClick={() => show('basket')}
            aria-label={cart.length ? `Basket, ${cart.length} for ${money(sum)}` : 'Basket, empty'}
          >
            <Icon name="bag" size={28} />
            {cart.length > 0 && <b>{cart.length}</b>}
          </button>
        </div>
      )}
      {mode === 'held' && <Held kit={kit} />}
      {mode === 'gift' && (
        <Sheet title="A ghost orchid">
          <p>A rare one. Its fireflies follow you until you leave.</p>
          <button type="button" className={css.go} onClick={play.closeGift}>
            Walk on
          </button>
        </Sheet>
      )}
      {mode === 'belt' && <Belt kit={kit} {...belt} />}
      {sheet === 'basket' && <Basket kit={kit} close={close} checkout={belt.start} />}
      {sheet === 'map' && <Plan kit={kit} close={close} about={() => show('about')} />}
      {sheet === 'finale' && <Finale kit={kit} close={close} />}
      {sheet === 'about' && <About kit={kit} close={close} />}
    </>
  );
}
