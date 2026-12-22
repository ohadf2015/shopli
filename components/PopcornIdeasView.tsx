import Link from 'next/link';
import Reveal from './Reveal';
import SeoHead from './SeoHead';
import PopcornPickCard from './PopcornPick';
import { PopcornPage } from './PopcornPage';
import { popcornAlternates } from './popcornAlternates';
import type { Closest } from '../lib/closest';
import type { PopcornPick } from '../lib/popcorn';
import { popcornPath } from '../lib/popcorn-path';
import { popcornCopy } from '../lib/popcorn-copy';
import { getRegion, type RegionCode } from '../lib/regions';
import { SITE_URL, breadcrumbJsonLd } from '../lib/seo';

const ART = ['card', 'doughnut', 'rainbow', 'notebook', 'bookmark', 'frame'];

export default function PopcornIdeasView({ region, pick, closest }: { region: string; pick: PopcornPick | null; closest: Closest | null }) {
  const t = popcornCopy(getRegion(region).lang);
  const hubUrl = `${SITE_URL}${popcornPath(region)}`;
  const url = `${SITE_URL}${popcornPath(region, '/ideas')}`;
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/popcorn-pens/ideas"
        canonical={url}
        hreflang={false}
        title={t.ideasTitle}
        description={t.ideasDescription}
        image={`${SITE_URL}/popcorn/idea-doughnut.webp`}
        jsonLd={breadcrumbJsonLd([{ name: t.name, url: hubUrl }, { name: t.ideasCrumb, url }])}
      >
        {popcornAlternates('/ideas')}
      </SeoHead>
      <PopcornPage region={region}>
        <h1 className="text-4xl font-extrabold leading-tight">{t.ideasH1}</h1>
        <p className="mt-2 text-lg">
          {t.ideasIntro} <Link href={`${popcornPath(region)}#sets`} className="font-bold underline">{t.toSet}</Link>
        </p>
        <p className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">{t.illustrations}</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.ideas.map(([title, body], i) => {
            const img = ART[i];
            return (
            <li key={img}>
              <Reveal delay={(i % 3) * 110} className="pop-reveal h-full overflow-hidden rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white">
              <img src={`/popcorn/idea-${img}.webp`} alt={`${t.illustration}: ${title}`} width={480} height={480} loading={i < 2 ? 'eager' : 'lazy'} className="w-full" />
              <div className="p-4">
                <h2 className="text-xl font-bold">{title}</h2>
                <p className="mt-1">{body}</p>
              </div>
              </Reveal>
            </li>
            );
          })}
        </ul>
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-bold">{t.drawWith}</h2>
          <PopcornPickCard pick={pick} closest={closest} placement="popcorn_ideas" region={region} />
        </section>
      </PopcornPage>
    </>
  );
}
