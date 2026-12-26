import { useEffect, useRef, useState } from 'react';
import { buyCopy } from '../../lib/buy-copy';
import { cdnImage } from '../../lib/img';
import type { MallProductInfo } from '../../lib/mall-product';
import type { IconName } from './icons';
import css from './mall.module.css';
import { BuyLink, find, Icon, Round } from './parts';
import { KINDS } from './scene/flora';
import { money } from './scene/stock';
import type { Kit } from './Scene';
import { useMall } from './store';
import { label, verdict } from './words';

const copy = buyCopy('en');

/** What Shopli knows about a product, asked for once per visit. */
const asked = new Map<string, Promise<MallProductInfo | null>>();
function useInfo(id: string, region: string) {
  const [info, setInfo] = useState<MallProductInfo | null | undefined>(undefined);
  useEffect(() => {
    let here = true;
    const key = `${region}/${id}`;
    if (!asked.has(key))
      asked.set(
        key,
        fetch(`/api/mall/product?id=${id}&region=${region}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
          .then((found) => {
            if (!found) asked.delete(key); // the next look asks again
            return found;
          }),
      );
    asked.get(key)!.then((found) => here && setInfo(found));
    return () => {
      here = false;
    };
  }, [id, region]);
  return info;
}

/** The thing itself comes first, turning in front of you. Its photos follow, one swipe each. */
function Gallery({ kit, photos, name }: { kit: Kit; photos: string[]; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const n = photos.length + 1;
  const go = (i: number) => {
    const el = box.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: kit.calm ? 'auto' : 'smooth' });
  };
  return (
    <div className={css.stage}>
      <div
        ref={box}
        className={css.slides}
        onScroll={(e) => {
          const el = e.currentTarget;
          kit.slide = el.scrollLeft / Math.max(1, el.clientWidth);
          setAt(Math.round(kit.slide));
        }}
      >
        <div />
        {photos.map((url, i) => (
          <div key={url}>
            <img
              src={cdnImage(url, 640)}
              alt={`${name}, photo ${i + 1} of ${photos.length}`}
              loading={i < 2 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
            />
          </div>
        ))}
      </div>
      <Round icon="back" name="Put it back" onClick={kit.play.putBack} className={css.leave} />
      {n > 1 && (
        <>
          <div className={css.thumbs}>
            {Array.from({ length: n }, (_, i) => (
              <button
                type="button"
                key={i}
                aria-label={i ? `Show photo ${i}` : 'Show the product'}
                aria-current={i === at}
                onClick={() => go(i)}
              >
                <i />
              </button>
            ))}
          </div>
          {at > 0 && <Round icon="back" name="Previous photo" onClick={() => go(at - 1)} className={css.before} />}
          {at < n - 1 && <Round icon="next" name="Next photo" onClick={() => go(at + 1)} className={css.after} />}
        </>
      )}
    </div>
  );
}

function PriceLine({ line }: { line: number[] }) {
  const lo = Math.min(...line);
  const hi = Math.max(...line);
  const at = (v: number, i: number) => [
    4 + (i * 312) / (line.length - 1),
    hi === lo ? 26 : 8 + ((hi - v) / (hi - lo)) * 36,
  ];
  const points = line.map((v, i) =>
    at(v, i)
      .map((x) => x.toFixed(1))
      .join(','),
  );
  return (
    <figure className={css.graph}>
      <svg
        viewBox="0 0 320 52"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Recorded prices from ${money(line[0])} to ${money(line[line.length - 1])}`}
      >
        <polygon points={`4,52 ${points.join(' ')} 316,52`} fill="#ff8a2b" fillOpacity="0.18" />
        <polyline
          points={points.join(' ')}
          fill="none"
          stroke="#141414"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption>
        <span>Lowest {money(lo)}</span>
        <span>Last {line.length} daily prices</span>
        <span>Highest {money(hi)}</span>
      </figcaption>
    </figure>
  );
}

const Fact = ({ icon, children }: { icon: IconName; children: React.ReactNode }) => (
  <li>
    <Icon name={icon} size={22} />
    <span>{children}</span>
  </li>
);

/** The product you hold: its photos, its price against its own past, and what Shopli's page says about it. */
export default function Held({ kit }: { kit: Kit }) {
  const held = useMall((s) => s.held)!;
  const inCart = useMall((s) => s.cart.includes(held.id));
  const d = find(held.id);
  const info = useInfo(d.id, kit.region);
  const flower = held.flower ? KINDS[held.flower] : null;
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    // In braces: Chrome returns a promise from scrollTo, and React would call it as the clean-up.
    box.current?.scrollTo?.(0, 0);
  }, [d.id]);
  const check = info?.check;
  const judged = check && check.kind !== 'new';
  return (
    <>
      <Gallery key={d.id} kit={kit} photos={info?.photos ?? []} name={d.name} />
      <section className={css.product} aria-label={d.name}>
        <div className={css.read} ref={box as any}>
          {flower && (
            <p className={css.gift}>
              <i style={{ background: `radial-gradient(circle at 40% 35%, ${flower.css})` }} />
              <span>
                <b>{flower.name}.</b> {flower.why}
              </span>
            </p>
          )}
          <div className={css.title}>
            <span className={`${css.tag} ${css[d.tag]}`}>{label(d)}</span>
            <h2>{d.name}</h2>
          </div>
          <div className={css.price}>
            <b>{money(d.price)}</b>
            {d.usual && <s>{money(d.usual)}</s>}
            {d.usual && <em>{Math.round((1 - d.price / d.usual) * 100)}% under its usual price</em>}
          </div>
          {info && (info.positive || info.orders > 0) && (
            <ul className={css.proof}>
              {info.positive && (
                <li>
                  <Icon name="thumb" size={20} />
                  <span>
                    <b>{info.positive}%</b> positive
                  </span>
                </li>
              )}
              {info.orders > 0 && (
                <li>
                  <Icon name="bag" size={20} />
                  <span>
                    <b>{info.orders.toLocaleString('en')}+</b> {info.orders === 1 ? 'order' : 'orders'}
                  </span>
                </li>
              )}
            </ul>
          )}
          <div className={css.check}>
            <h3>
              {judged ? <span className={css[check.kind]}>{check.label}</span> : 'The price so far'}
              {info?.checked && <small>{info.checked}</small>}
            </h3>
            <p>{judged ? check.reason : verdict(d, money)}</p>
            {d.line && d.line.length > 4 && <PriceLine line={d.line} />}
          </div>
          {info === undefined && (
            <div className={css.ghost} role="status" aria-label="Getting the photos and details" />
          )}
          {info && (
            <ul className={css.facts}>
              {info.coupon && (
                <Fact icon="tag">
                  <b>Code {info.coupon.code}</b>
                  {info.coupon.terms && <small>{info.coupon.terms}</small>}
                </Fact>
              )}
              <Fact icon="truck">{info.freeShipping ? 'Free shipping' : 'AliExpress adds shipping at checkout'}</Fact>
              <Fact icon="shield">{copy.protection}</Fact>
              {info.seller && <Fact icon="store">Sold by {info.seller}</Fact>}
              {info.listPrice && (
                <Fact icon="info">
                  {copy.listPrice} is {money(info.listPrice)}
                </Fact>
              )}
              {info.tax && (
                <Fact icon="info">
                  {info.tax.text}{' '}
                  <a href={info.tax.source} target="_blank" rel="noopener">
                    Official rule
                  </a>
                </Fact>
              )}
            </ul>
          )}
          {info?.buyers && (
            <div className={css.buyers}>
              <h3>What buyers say</h3>
              {info.buyers.quotes.map((q) => (
                <blockquote key={q.text}>
                  {q.text}
                  <small>
                    {q.stars} of 5 stars, {q.country}
                  </small>
                </blockquote>
              ))}
            </div>
          )}
          {info && info.title !== d.name && <p className={css.small}>{info.title}</p>}
          <p className={css.small}>{copy.note}</p>
        </div>
        <div className={css.buy}>
          <button type="button" className={css.quiet} onClick={kit.play.addHeld}>
            <Icon name={inCart ? 'bin' : 'bag'} />
            {inCart ? 'Take out' : 'Add to basket'}
          </button>
          <BuyLink item={d} place="held" region={kit.region} className={css.go}>
            {copy.cta}
          </BuyLink>
        </div>
      </section>
    </>
  );
}
