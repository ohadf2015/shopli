import { FEATURED_ON } from '../lib/featured-on';

const LABEL: Record<string, string> = {
  en: 'Featured on',
  he: 'Shopli מופיע גם באתרים האלה',
  fr: 'Présenté sur',
  de: 'Gelistet auf',
  es: 'Aparece en',
  it: 'Presente su',
  ru: 'Нас можно найти на',
};

const BADGE_HEIGHT = 28;

export default function FeaturedOn({ lang }: { lang: string }) {
  return (
    <aside
      aria-label={LABEL[lang] || LABEL.en}
      className="featured-on max-w-6xl mx-auto px-4 sm:px-6 pb-10 flex flex-wrap items-center gap-x-5 gap-y-3"
    >
      <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
        {LABEL[lang] || LABEL.en}
      </span>
      {FEATURED_ON.map((b) => (
        <a
          key={b.name}
          href={b.href}
          target="_blank"
          rel={b.rel || undefined}
          title={`Shopli on ${b.name}`}
          className="text-xs"
          style={{ color: 'var(--shopli-warm-gray)' }}
        >
          {b.img ? (
            <img
              src={b.img.src}
              alt={`Featured on ${b.name}`}
              height={BADGE_HEIGHT}
              width={Math.round((b.img.width / b.img.height) * BADGE_HEIGHT)}
              loading="lazy"
              decoding="async"
            />
          ) : (
            b.name
          )}
        </a>
      ))}
    </aside>
  );
}
