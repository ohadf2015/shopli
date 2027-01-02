import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Header from '../../components/Header';
import Icon from '../../components/icons';
import SeoHead from '../../components/SeoHead';
import { getRegion, RegionCode, type RegionConfig } from '../../lib/regions';
import { plural, shortCount, type PageLang } from '../../lib/page-format';
import { kitUi } from '../../lib/mood-i18n/ui';
import { useWishlist, WishlistItem } from '../../lib/useWishlist';
import { productImage } from '../../lib/img';
import { offDom, posthogDistinctId, trackConversion } from '../../lib/analytics';
import { mailCopy, signupMessage } from '../../lib/mail-copy';
import WishlistBasket, { useBasketOpened } from '../../components/WishlistBasket';
import { basketCopy, basketHref } from '../../lib/basket';
import StarterDeals from '../../components/StarterDeals';
import { savedCopy, type PriceMove } from '../../lib/saved-prices';
import { useSavedPrices } from '../../lib/useSavedPrices';

interface WishlistCopy {
  title: string;
  description: string;
  count: (n: number) => string;
  none: string;
  empty: string;
  emptyHint: string;
  browse: string;
  mailTitle: string;
  mailLine: string;
  save: string;
}

const COPY: Record<RegionConfig['lang'], WishlistCopy> = {
  en: {
    title: 'My Wishlist',
    description: 'Saved products you love — your wishlist awaits.',
    count: (n) => `You have ${n} saved ${n === 1 ? 'product' : 'products'}`,
    none: "You haven't saved any products yet",
    empty: 'Your wishlist is empty',
    emptyHint: 'Tap the heart 🧡 on products you love to save them for later',
    browse: 'Browse products',
    mailTitle: 'Save your wishlist to email',
    mailLine: 'Enter your email and get notified when prices drop on your saved items',
    save: 'Save',
  },
  he: {
    title: 'המועדפים שלי',
    description: 'שמרתם מוצרים שאהבתם? המועדפים שלכם מחכים לכם כאן.',
    count: (n) => `יש לך ${n} מוצרים שמורים`,
    none: 'עדיין לא שמרתם מוצרים',
    empty: 'המועדפים שלך ריקים',
    emptyHint: 'לחצו על הלב 🧡 ליד מוצרים שאהבתם כדי לשמור אותם למועד מאוחר יותר',
    browse: 'גלו מוצרים',
    mailTitle: 'שמרו את המועדפים שלכם למייל',
    mailLine: 'הכניסו אימייל וקבלו התראה כשיש ירידת מחיר על המוצרים ששמרתם',
    save: 'שמרו',
  },
  fr: {
    title: 'Mes favoris',
    description: 'Les produits que vous avez enregistrés, avec leur prix du moment.',
    count: (n) => plural('fr', n, `Vous avez ${n} produit enregistré`, `Vous avez ${n} produits enregistrés`),
    none: 'Vous n’avez encore rien enregistré',
    empty: 'Votre liste est vide',
    emptyHint: 'Touchez le cœur sur un produit qui vous plaît pour le retrouver ici.',
    browse: 'Voir les produits',
    mailTitle: 'Recevez les baisses de prix par e-mail',
    mailLine: 'Laissez votre e-mail et nous vous écrirons quand le prix d’un de vos favoris baisse.',
    save: 'Enregistrer',
  },
  de: {
    title: 'Meine Wunschliste',
    description: 'Deine gemerkten Produkte mit dem aktuellen Preis.',
    count: (n) => plural('de', n, `Du hast ${n} Produkt gemerkt`, `Du hast ${n} Produkte gemerkt`),
    none: 'Du hast noch nichts gemerkt',
    empty: 'Deine Wunschliste ist leer',
    emptyHint: 'Tippe bei einem Produkt auf das Herz, dann findest du es hier wieder.',
    browse: 'Produkte ansehen',
    mailTitle: 'Preissenkungen per E-Mail',
    mailLine: 'Einfach E-Mail-Adresse eintragen. Sobald etwas von der Liste günstiger wird, kommt eine Nachricht.',
    save: 'Speichern',
  },
  es: {
    title: 'Mis favoritos',
    description: 'Los productos que has guardado, con su precio actual.',
    count: (n) => plural('es', n, `Tienes ${n} producto guardado`, `Tienes ${n} productos guardados`),
    none: 'Todavía no has guardado nada',
    empty: 'Tu lista está vacía',
    emptyHint: 'Toca el corazón de un producto que te guste y lo tendrás aquí.',
    browse: 'Ver productos',
    mailTitle: 'Recibe las bajadas de precio por email',
    mailLine: 'Déjanos tu email y te escribiremos cuando baje el precio de algo que has guardado.',
    save: 'Guardar',
  },
  it: {
    title: 'I miei preferiti',
    description: 'I prodotti che hai salvato, con il prezzo attuale.',
    count: (n) => plural('it', n, `Hai ${n} prodotto salvato`, `Hai ${n} prodotti salvati`),
    none: 'Non hai ancora salvato niente',
    empty: 'La tua lista è vuota',
    emptyHint: 'Tocca il cuore su un prodotto che ti piace e lo ritrovi qui.',
    browse: 'Guarda i prodotti',
    mailTitle: 'Ricevi i cali di prezzo via email',
    mailLine: 'Lascia la tua email e ti scriviamo quando scende il prezzo di qualcosa che hai salvato.',
    save: 'Salva',
  },
  ru: {
    title: 'Моё избранное',
    description: 'Сохранённые товары и их текущая цена.',
    count: (n) => `Сохранено товаров: ${n}`,
    none: 'Вы пока ничего не сохранили',
    empty: 'В избранном пусто',
    emptyHint: 'Нажмите на сердечко у товара, который понравился, и он появится здесь.',
    browse: 'Смотреть товары',
    mailTitle: 'Письмо, когда цена снизится',
    mailLine: 'Оставьте почту, и мы напишем, когда что-то из избранного подешевеет.',
    save: 'Сохранить',
  },
};

/** Minimal product card rendering inside the wishlist page — avoids importing the full ProductCard component tree just for the wishlist page. */
function WishlistItemCard({
  item,
  rtl,
  currencySymbol,
  region,
  onRemove,
  buyLabel,
  openedLabel,
  opened,
  onOpen,
  move,
  lang,
  currency,
}: {
  item: WishlistItem;
  rtl: boolean;
  currencySymbol: string;
  region: string;
  onRemove: (id: string) => void;
  buyLabel: string;
  openedLabel: string;
  opened: boolean;
  onOpen: (id: string) => void;
  move: PriceMove | null;
  lang: PageLang;
  currency: string;
}) {
  const day = (t: number) => new Date(t).toLocaleDateString(lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long' });
  const buyHref = basketHref(item);
  const productUrl = `/${region}/product/${encodeURIComponent(item.id)}`;
  // A price saved on another country's page would carry the wrong symbol here.
  const price = !item.currency || item.currency === currency ? Number(item.price) || 0 : 0;

  return (
    <article className="product-card group overflow-hidden flex flex-col h-full relative">
      {/* Link to product page */}
      <a
        href={productUrl}
        className="absolute inset-0 z-0"
        aria-label={item.title}
      />

      {/* Image: taps go through to the link above, except on the remove button */}
      <div className="aspect-square bg-[#FFF4E4] overflow-hidden relative pointer-events-none">
        {item.imageUrl ? (
          <img
            {...productImage(item.imageUrl, 400, '(max-width: 640px) 50vw, 400px')}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ color: 'var(--shopli-warm-gray)' }}>
            <Icon name="package" size={32} />
          </div>
        )}

        {/* Remove button */}
        <button
          type="button"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRemove(item.id); }}
          className="absolute top-2 start-2 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center z-10 pointer-events-auto transition-all hover:scale-110"
          aria-label={kitUi(lang).removeWish}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--shopli-warm-gray)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {item.freeShipping && (
          <span className="absolute bottom-2 start-2 flex items-center gap-0.5 text-[0.55rem] font-semibold px-1.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm " style={{ color: 'var(--shopli-teal)' }}>
            <Icon name="truck" size={10} />
            {kitUi(lang).freeShip}
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-col flex-1 p-3">
        <h3 className="font-semibold text-xs sm:text-sm leading-tight line-clamp-2 mb-1.5" style={{ color: 'var(--shopli-navy)' }}>
          {item.title}
        </h3>

        {price > 0 && (
          <div className="flex items-baseline gap-1.5 flex-wrap mb-1">
            <span className="font-bold text-sm sm:text-base tabular-nums" style={{ color: 'var(--shopli-teal)' }} dir="ltr">
              {currencySymbol}{price.toFixed(2)}
            </span>
          </div>
        )}
        {move && (
          <p className="text-xs font-semibold mb-1.5" style={{ color: move.pct < 0 ? '#047857' : 'var(--shopli-warm-gray)' }}>
            {(move.pct < 0 ? savedCopy(lang).down : savedCopy(lang).up)(Math.abs(move.pct), day(move.since))}
          </p>
        )}

        <div className="flex items-center gap-1 flex-wrap mt-auto" style={{ color: 'var(--shopli-warm-gray)' }}>
          {(item.rating || 0) > 0 && (
            <>
              <Icon name="star" size={11} className="text-yellow-500 shrink-0" />
              <span className="text-[0.65rem] font-medium tabular-nums">
                {((item.rating || 0) / 20).toFixed(1)}
              </span>
            </>
          )}
          {(item.volume || 0) > 0 && (
            <span className="text-[0.6rem] sm:text-[0.65rem]">
              {kitUi(lang).sold(shortCount(item.volume, lang))}
            </span>
          )}
        </div>

        {buyHref && (
          <a
            href={buyHref}
            target="_blank"
            rel="noopener noreferrer sponsored nofollow"
            data-cta="wishlist_card"
            data-product-id={item.id}
            ref={offDom({ 'data-product-title': item.title, 'data-price': String(price) })}
            data-region={region}
            onClick={() => onOpen(item.id)}
            className="relative z-10 mt-2 inline-flex items-center justify-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-opacity hover:opacity-90"
            style={opened
              ? { background: 'rgba(16,185,129,0.1)', color: '#047857' }
              : { background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
          >
            <Icon name={opened ? 'check' : 'cart'} size={12} />
            {opened ? openedLabel : buyLabel}
          </a>
        )}
      </div>
    </article>
  );
}

export default function WishlistPage() {
  const router = useRouter();
  const region = (router.query.region as string) || 'eu';
  const config = getRegion(region as RegionCode);
  if (!config) return null;
  const rtl = config.direction === 'rtl';
  const lang = config.lang || 'en';
  const t = COPY[lang];

  const { items: wishlistItems, remove, count, ready } = useWishlist();
  const { opened, markOpened, reset } = useBasketOpened();
  const basket = basketCopy(lang);
  const [email, setEmail] = useState('');
  const [emailStatus, setEmailStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fresh = useSavedPrices([...wishlistItems].sort((a, b) => b.addedAt - a.addedAt).map((i) => i.id), region);
  const moveFor = (id: string) => fresh.get(id)?.move ?? null;
  const fell = wishlistItems.filter((i) => (moveFor(i.id)?.pct ?? 0) < 0).length;
  // Price drops first, then newest.
  const sorted = wishlistItems
    .map((i) => { const now = fresh.get(i.id); return now ? { ...i, price: now.price, currency: now.currency } : i; })
    .sort((a, b) => Math.min(moveFor(a.id)?.pct ?? 0, 0) - Math.min(moveFor(b.id)?.pct ?? 0, 0) || b.addedAt - a.addedAt);

  const handleEmailSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!email.trim()) return;
      setSubmitting(true);
      setEmailStatus(null);
      try {
        const res = await fetch('/api/newsletter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // The ids are the point: price-drop alerts on YOUR saved items need
          // to know which items those are (first-party data, kg 143).
          body: JSON.stringify({
            email: email.trim(),
            region,
            wishlist: true,
            items: sorted.map((i) => i.id),
            consent_text: mailCopy(region).consentAlerts,
            distinct_id: posthogDistinctId(),
          }),
        });
        const data = await res.json();
        const copy = mailCopy(region);
        const ok = !!data.ok && data.confirmation !== 'not_sent';
        setEmailStatus({ ok, message: data.ok ? signupMessage(copy, data.confirmation, 'alerts') : copy.form.error });
        if (ok) {
          setEmail('');
          trackConversion('wishlist_alerts_signup_completed', { form: 'wishlist_alerts', region, items_count: sorted.length });
        }
      } catch {
        setEmailStatus({ ok: false, message: mailCopy(region).form.error });
      }
      setSubmitting(false);
    },
    [email, region, sorted],
  );

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/wishlist"
        title={`${t.title} | Shopli`}
        description={t.description}
        noindex
      />
      <Header currentRegion={region as RegionCode} dir={config.direction} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 gr-no-record rr-mask" data-gr-no-capture="">
        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-extrabold mb-2" style={{ color: 'var(--shopli-navy)' }}>
            <span className="inline-flex items-center gap-2">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--shopli-orange)" stroke="var(--shopli-orange)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
              </svg>
              {t.title}
            </span>
          </h1>
          <p className="text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
            {!ready ? '\u00a0' : count > 0 ? t.count(count) : t.none}
          </p>
          {fell > 0 && (
            <p className="mt-1 text-base font-bold" style={{ color: '#047857' }} role="status">{savedCopy(lang).fell(fell)}</p>
          )}
        </div>

        {!ready ? null : count === 0 ? (
          /* Empty state */
          <div className="text-center py-20">
            <div className="w-20 h-20 mx-auto mb-6 rounded-3xl flex items-center justify-center" style={{ background: 'oklch(90% 0.06 45)', color: 'var(--shopli-orange-text)' }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
              </svg>
            </div>
            <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--shopli-navy)' }}>
              {t.empty}
            </h2>
            <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: 'var(--shopli-warm-gray)' }}>
              {t.emptyHint}
            </p>
            <Link href={`/${region}`} className="btn-primary">
              {t.browse}
            </Link>
            <div className="text-start max-w-3xl mx-auto">
              <StarterDeals region={region} lang={lang} sym={config.currencySymbol} rtl={rtl} rail="wishlist_starter" />
            </div>
          </div>
        ) : (
          <>
            <WishlistBasket
              items={sorted}
              region={region}
              lang={lang}
              currency={config.currency}
              currencySymbol={config.currencySymbol}
              opened={opened}
              onOpen={markOpened}
              onReset={reset}
            />

            {/* Product grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-12">
              {sorted.map((item) => (
                <WishlistItemCard
                  key={item.id}
                  item={item}
                  rtl={rtl}
                  currencySymbol={config.currencySymbol}
                  region={region}
                  onRemove={remove}
                  buyLabel={basket.buyOne}
                  openedLabel={basket.opened}
                  opened={opened.has(item.id)}
                  onOpen={markOpened}
                  move={moveFor(item.id)}
                  lang={lang}
                  currency={config.currency}
                />
              ))}
            </div>

            {/* Email capture — save wishlist for price-drop notifications */}
            <section className="max-w-2xl mx-auto">
              <div className="rounded-2xl p-6 md:p-8 text-center" style={{ background: 'var(--shopli-navy)', color: 'white' }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--shopli-orange)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3">
                  <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                </svg>
                <h2 className="text-lg font-bold mb-2">
                  {t.mailTitle}
                </h2>
                <p className="text-sm mb-4 max-w-md mx-auto" style={{ color: 'oklch(70% 0.02 80)' }}>
                  {t.mailLine}
                </p>
                <form onSubmit={handleEmailSubmit} className="flex gap-2 max-w-sm mx-auto">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={mailCopy(region).form.placeholder}
                    className="flex-1 min-w-0 px-4 py-2.5 rounded-xl text-sm text-gray-900 placeholder-gray-400 border-0 focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl font-bold text-sm shrink-0 disabled:opacity-50 cursor-pointer"
                    style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
                  >
                    {submitting ? '...' : t.save}
                  </button>
                </form>
                {emailStatus && (
                  <p className={`text-xs mt-2 ${emailStatus.ok ? '' : 'text-red-300'}`} style={{ color: emailStatus.ok ? 'oklch(80% 0.05 130)' : undefined }}>
                    {emailStatus.message}
                  </p>
                )}
                <p className="text-xs mt-3" style={{ color: 'oklch(70% 0.02 80)' }}>
                  {mailCopy(region).consentAlerts}
                </p>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}