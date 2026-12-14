import { giftCopy, giftThemesBySlugs, gt, isGiftLang } from '../lib/gifts';

/** Entry point to the gift edit pages. Shown in every region, since the copy exists in all seven site languages. */
export default function GiftEditsRow({ region, lang, rtl, openThemes }: { region: string; lang: string; rtl: boolean; openThemes: string[] }) {
  if (!isGiftLang(lang)) return null;
  const t = giftCopy(lang);
  return (
    <section aria-labelledby="gift-edits" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="gift-edits" className="text-xl sm:text-2xl font-bold m-0">{t.homeRow}</h2>
          <p className="text-sm m-0" style={{ color: '#5C554C' }}>{t.homeRowSub}</p>
        </div>
        <a href={`/${region}/gifts`} className="text-sm font-bold underline underline-offset-4 whitespace-nowrap" style={{ color: 'var(--shopli-ink)' }}>
          {t.open} <span aria-hidden="true">{rtl ? '←' : '→'}</span>
        </a>
      </div>
      <div className="gift-more-grid">
        {giftThemesBySlugs(openThemes).map((th) => (
          <a
            key={th.slug}
            href={`/${region}/gifts/${th.slug}`}
            data-track="gift-edit-row"
            className="gift-mini"
            style={{ '--gift-a': th.tones[0], '--gift-b': th.tones[1] } as React.CSSProperties}
          >
            <span aria-hidden="true" className="gift-mini-glyph">{th.glyph}</span>
            <span>{gt(th.title, lang)}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
