import type { PopcornPick } from '../lib/popcorn';
import { popcornCopy, TIME_ZONES } from '../lib/popcorn-copy';
import { getRegion } from '../lib/regions';
import { outHref } from '../lib/out-link';
import { productImage, cdnImage } from '../lib/img';
import type { Closest } from '../lib/closest';
import ClosestProducts from './ClosestProducts';
import PhotoButton from './PhotoButton';
import Fold from './Fold';

/** The single recommended set, with only the things that were actually looked up. */
export default function PopcornPickCard({ pick, closest, placement, region }: { pick: PopcornPick | null; closest: Closest | null; placement: string; region: string }) {
  const config = getRegion(region);
  const t = popcornCopy(config.lang).card;
  const checked = (iso: string) =>
    new Intl.DateTimeFormat(config.locale === 'en-EU' ? 'en-GB' : config.locale, {
      day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONES[region],
      ...(region === 'il' ? {} : { timeZoneName: 'short' }),
    }).format(new Date(iso));
  if (!pick) return <ClosestProducts region={region} closest={closest} none={t.none} affiliate={t.affiliate} />;
  const { set, reviews } = pick;
  const photos = (reviews?.reviews.flatMap((r) => r.photos) || []).slice(0, 4);
  const good = reviews?.reviews.find((r) => r.stars >= 4 && r.text.length > 15);
  const bad = reviews?.reviews.find((r) => r.stars <= 3 && r.text.length > 15);
  return (
    <article
      className="product-card grid gap-5 rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white p-4 shadow-[var(--shopli-shadow)] sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
      data-product-id={set.id}
      data-product-title={set.title}
      data-price={set.price}
      data-currency={set.currency}
      data-region={region}
      data-category="popcorn-pens"
    >
      <figure className="m-0">
        <PhotoButton photos={[set.imageUrl]} region={region} place="guide_product">
          <img {...productImage(set.imageUrl, 480, '(min-width: 768px) 420px, 100vw')} alt={set.title} className="aspect-square w-full rounded-2xl object-cover" />
        </PhotoButton>
        <figcaption className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">{t.sellerPhoto}</figcaption>
      </figure>
      <div className="flex flex-col gap-4">
        <p className="text-4xl font-extrabold">{config.currencySymbol}{set.price} <span className="text-sm font-normal text-[color:var(--shopli-warm-gray)]">{t.beforeShipping}</span></p>
        <ul className="space-y-1 font-semibold">
          <li><Tick />{t.checkedAt(checked(pick.checkedAt))}</li>
          {set.volume > 0 && <li><Tick />{t.orders(set.volume.toLocaleString(config.locale))}</li>}
          {reviews && reviews.ratingCount > 0 && (
            <li><Tick />{t.rating(reviews.averageStars.toFixed(1), reviews.ratingCount)}</li>
          )}
        </ul>
        {reviews && reviews.ratingCount > 0 && (
          <div aria-label={t.histogram}>
            {([5, 4, 3, 2, 1] as const).map((s) => (
              <div key={s} className="flex items-center gap-2 text-xs">
                <span className="w-6">{s}★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[color:var(--shopli-line)]">
                  <span className="pop-bar block h-full bg-[color:var(--shopli-orange)]" style={{ width: `${(100 * reviews.histogram[s]) / reviews.ratingCount}%` }} />
                </span>
                <span className="w-6 text-end">{reviews.histogram[s]}</span>
              </div>
            ))}
          </div>
        )}
        <a
          href={outHref(set.affiliateLink)}
          target="_blank"
          rel="sponsored nofollow noopener"
          data-cta={placement}
          className="pop-cta flex min-h-14 items-center justify-center rounded-2xl bg-[color:var(--shopli-orange)] text-lg font-extrabold text-[color:var(--shopli-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--shopli-ink)]"
        >
          {t.buy}
        </a>
        <p className="text-xs text-[color:var(--shopli-warm-gray)]">{t.affiliate}</p>
      </div>
      {(photos.length > 0 || good || bad) && (
        <div className="md:col-span-2">
          <h3 className="mb-2 font-bold">{t.fromBuyers}</h3>
          {photos.length > 0 && (
            <div className="mb-3 grid grid-cols-4 gap-2">
              {photos.map((src, i) => (
                <PhotoButton key={src} photos={photos} at={i} region={region} place="guide_buyer">
                  <img src={cdnImage(src, 220)} alt={t.buyerPhoto} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                </PhotoButton>
              ))}
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {[good, bad].map((r) => r && (
              <blockquote key={r.id} className="m-0 rounded-2xl bg-[color:var(--shopli-cream)] p-3 text-sm">
                <p className="font-bold">{r.stars}★</p>
                <p>{r.text}</p>
              </blockquote>
            ))}
          </div>
          <p className="mt-2 text-xs text-[color:var(--shopli-warm-gray)]">{t.reviewsSource}</p>
        </div>
      )}
      <Fold label={t.how} className="md:col-span-2">
        <p>{t.howBody}</p>
        <p><strong>{t.notChecked}</strong> {t.notCheckedBody}</p>
      </Fold>
    </article>
  );
}

const Tick = () => (
  <svg viewBox="0 0 20 20" className="me-2 inline h-5 w-5 align-text-bottom text-[color:var(--shopli-drop)]" aria-hidden="true">
    <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
