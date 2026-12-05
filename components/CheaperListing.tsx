import { useEffect, useState } from 'react';
import Icon from './icons';
import { outHref } from '../lib/out-link';
import type { CheapestResult } from '../lib/duplicates-live';

type Copy = { title: (save: string) => string; at: string; stats: (pct: number, orders: number) => string; check: string; buy: string; best: (n: number) => string };

const COPY: Record<string, Copy> = {
  en: { title: (s) => `Same item, ${s} less at another store`, at: 'Their price', stats: (p, o) => `${p}% positive, ${o} orders`, check: 'Matched by photo and name. Shipping isn’t included, and check you pick the same option.', buy: 'See that listing', best: (n) => `We checked ${n} other listings with this photo. None is a clearly better buy.` },
  he: { title: (s) => `אותו מוצר ב-${s} פחות בחנות אחרת`, at: 'המחיר שם', stats: (p, o) => `${p}% משוב חיובי, ${o} הזמנות`, check: 'זיהינו לפי התמונה והשם. המחיר בלי משלוח, וכדאי לוודא שבחרתם אותה אפשרות.', buy: 'לצפייה בהצעה הזולה', best: (n) => `בדקנו הצעות נוספות עם אותה תמונה (${n}). לא מצאנו אחת משתלמת יותר באופן ברור.` },
  de: { title: (s) => `Gleicher Artikel, ${s} weniger bei einem anderen Händler`, at: 'Preis dort', stats: (p, o) => `${p}% positiv, ${o} Bestellungen`, check: 'Über Foto und Namen zugeordnet. Ohne Versand; bitte dieselbe Variante wählen.', buy: 'Dieses Angebot ansehen', best: (n) => `Weitere Angebote mit diesem Foto geprüft: ${n}. Keines lohnt sich deutlich mehr.` },
  fr: { title: (s) => `Le même article, ${s} de moins dans une autre boutique`, at: 'Son prix', stats: (p, o) => `${p}% d’avis positifs, ${o} commandes`, check: 'Rapproché par la photo et le nom. Hors livraison ; vérifiez l’option choisie.', buy: 'Voir cette offre', best: (n) => `Autres offres avec cette photo vérifiées : ${n}. Aucune n’est nettement plus intéressante.` },
  es: { title: (s) => `El mismo artículo, ${s} menos en otra tienda`, at: 'Su precio', stats: (p, o) => `${p}% positivo, ${o} pedidos`, check: 'Emparejado por foto y nombre. Sin envío; elige la misma opción.', buy: 'Ver esa oferta', best: (n) => `Otros anuncios con esta foto revisados: ${n}. Ninguno compensa claramente.` },
  it: { title: (s) => `Stesso articolo, ${s} in meno in un altro negozio`, at: 'Il suo prezzo', stats: (p, o) => `${p}% positivo, ${o} ordini`, check: 'Abbinato per foto e nome. Spedizione esclusa; scegli la stessa variante.', buy: 'Vedi quell’offerta', best: (n) => `Altri annunci con questa foto controllati: ${n}. Nessuno conviene chiaramente di più.` },
  ru: { title: (s) => `Тот же товар в другом магазине дешевле на ${s}`, at: 'Цена там', stats: (p, o) => `${p}% положительных отзывов, заказов: ${o}`, check: 'Подобрано по фото и названию. Без учёта доставки; проверьте комплектацию.', buy: 'Открыть это предложение', best: (n) => `Проверили другие предложения с этим фото (${n}). Явно выгоднее не нашлось.` },
};

export default function CheaperListing({ productId, region, lang, currencySymbol }: { productId: string; region: string; lang: string; currencySymbol: string }) {
  const [result, setResult] = useState<CheapestResult | null>(null);
  useEffect(() => {
    setResult(null);
    const ctrl = new AbortController();
    fetch(`/api/products/cheapest?region=${encodeURIComponent(region)}&id=${encodeURIComponent(productId)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.ok && setResult(d))
      .catch(() => {});
    return () => ctrl.abort();
  }, [productId, region]);

  if (!result || !result.matches) return null;
  const t = COPY[lang] || COPY.en;
  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const c = result.cheaper;

  if (!c) {
    return (
      <p className="mb-6 flex items-start gap-2 text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
        <Icon name="search" size={15} className="mt-0.5 shrink-0" />
        {t.best(result.matches)}
      </p>
    );
  }
  return (
    <section
      className="mb-6 rounded-xl border bg-white p-4"
      style={{ borderColor: 'var(--shopli-orange)' }}
      data-product-id={c.id}
      data-product-title={c.title}
      data-price={c.price.toFixed(2)}
      data-currency={currencySymbol}
      data-region={region}
    >
      <h2 className="text-sm sm:text-base font-bold" style={{ color: 'var(--shopli-navy)' }}>
        {t.title(money(result.price - c.price))}
      </h2>
      <p className="mt-1 text-sm" style={{ color: 'var(--shopli-navy)' }}>
        {t.at}: <strong dir="ltr">{money(c.price)}</strong>
        {c.shopName ? ` · ${c.shopName}` : ''}
        {c.rating > 0 ? ` · ${t.stats(Math.round(c.rating), c.volume)}` : ''}
      </p>
      <p className="mt-1 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{t.check}</p>
      <a
        href={outHref(c.affiliateLink)}
        target="_blank"
        rel="nofollow sponsored noopener noreferrer"
        data-cta="pdp_cheaper"
        className="mt-2 inline-flex items-center gap-1.5 py-2 text-sm font-bold underline underline-offset-4"
        style={{ color: 'var(--shopli-orange-text)' }}
      >
        {t.buy}
        <Icon name="external" size={14} rtl={lang === 'he'} />
      </a>
    </section>
  );
}
