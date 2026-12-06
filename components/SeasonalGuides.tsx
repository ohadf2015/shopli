import Image from 'next/image';
import type { SeasonalGuide } from '../lib/home-markdown';

export default function SeasonalGuides({ guides, region, rtl }: { guides?: SeasonalGuide[]; region: string; rtl: boolean }) {
  if (!guides?.length) return null;
  return (
    <section aria-labelledby="seasonal-guides" className="flex flex-col gap-3">
      <h2 id="seasonal-guides" className="text-xl sm:text-2xl font-bold m-0">
        {rtl ? 'מדריכי מתנות לעונה' : 'Gift guides for the season'}
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {guides.map((g) => (
          <a
            key={g.slug}
            href={`/${region}/blog/${g.slug}`}
            data-track="seasonal-guide"
            className="guide-card rounded-2xl bg-white overflow-hidden flex flex-col"
            style={{ border: '1px solid var(--shopli-line)', color: 'var(--shopli-ink)', textDecoration: 'none' }}
          >
            {g.image && (
              <Image src={g.image} alt="" width={1600} height={900} sizes="(min-width: 640px) 33vw, 100vw" className="w-full h-auto block" style={{ aspectRatio: '16 / 9', objectFit: 'cover' }} />
            )}
            <span className="px-4 py-3 text-sm sm:text-base font-semibold leading-snug">{g.title}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
