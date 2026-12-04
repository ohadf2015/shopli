import { useEffect, useState } from 'react';
import Icon from './icons';
import { outHref } from '../lib/out-link';
import type { CheapestResult } from '../lib/duplicates-live';

type Copy = { title: (save: string) => string; at: string; check: string; buy: string; best: (n: number) => string };

const COPY: Record<string, Copy> = {
  en: { title: (s) => `Same item, ${s} cheaper at another store`, at: 'Their price', check: 'Matched by photo and name. Check you pick the same option.', buy: 'See the cheaper listing', best: (n) => `We compared ${n + 1} listings with this photo. None is meaningfully cheaper than this one.` },
  he: { title: (s) => `אותו מוצר, זול ב-${s} בחנות אחרת`, at: 'המחיר שם', check: 'זוהה לפי תמונה ושם. בדקו שבחרתם את אותה אפשרות.', buy: 'לרשימה הזולה', best: (n) => `השווינו ${n + 1} רשימות עם אותה תמונה. אף אחת לא זולה בהרבה מזו.` },
  de: { title: (s) => `Gleicher Artikel, ${s} günstiger bei einem anderen Händler`, at: 'Preis dort', check: 'Über Foto und Namen zugeordnet. Bitte dieselbe Variante wählen.', buy: 'Günstigeres Angebot ansehen', best: (n) => `${n + 1} Angebote mit diesem Foto verglichen. Keines ist deutlich günstiger.` },
  fr: { title: (s) => `Le même article, ${s} moins cher dans une autre boutique`, at: 'Son prix', check: 'Rapproché par la photo et le nom. Vérifiez l’option choisie.', buy: 'Voir l’offre moins chère', best: (n) => `${n + 1} offres avec cette photo comparées. Aucune n’est nettement moins chère.` },
  es: { title: (s) => `El mismo artículo, ${s} más barato en otra tienda`, at: 'Su precio', check: 'Emparejado por foto y nombre. Elige la misma opción.', buy: 'Ver la oferta más barata', best: (n) => `Comparamos ${n + 1} anuncios con esta foto. Ninguno es claramente más barato.` },
  it: { title: (s) => `Stesso articolo, ${s} in meno in un altro negozio`, at: 'Il suo prezzo', check: 'Abbinato per foto e nome. Scegli la stessa variante.', buy: 'Vedi l’offerta più economica', best: (n) => `Abbiamo confrontato ${n + 1} annunci con questa foto. Nessuno costa molto meno.` },
  ru: { title: (s) => `Тот же товар на ${s} дешевле в другом магазине`, at: 'Цена там', check: 'Найдено по фото и названию. Проверьте, что выбрали ту же комплектацию.', buy: 'Открыть более дешёвый', best: (n) => `Сравнили объявлений с этим фото: ${n + 1}. Заметно дешевле нет.` },
};

export default function CheaperListing({ productId, title, region, lang, currencySymbol }: { productId: string; title: string; region: string; lang: string; currencySymbol: string }) {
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
      data-product-title={title}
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
        {c.rating > 0 ? ` · ★ ${(c.rating / 20).toFixed(1)}` : ''}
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
        <Icon name="external" size={14} />
      </a>
    </section>
  );
}
