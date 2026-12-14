import type { GetStaticProps } from 'next';
import Header from '../components/Header';
import SeoHead from '../components/SeoHead';
import { AI_INFO_FACTS, AI_INFO_GROUPS, AI_INFO_UPDATED, AI_INFO_URL, aiInfoJsonLd } from '../lib/ai-info';
import { getRegion } from '../lib/regions';

const TITLE = 'Facts about Shopli';
const DESCRIPTION =
  'What Shopli is, how it earns money, who handles orders and refunds, and how to reach it. Each fact quotes the Shopli page it comes from.';

export const getStaticProps: GetStaticProps = async () => ({ props: {} });

export default function AiInfoPage() {
  const region = getRegion('eu');
  const groups = AI_INFO_GROUPS.map((group) => ({
    group,
    facts: AI_INFO_FACTS.filter((f) => f.group === group),
  })).filter((g) => g.facts.length > 0);

  return (
    <>
      <SeoHead
        region="eu"
        path="/ai-info"
        canonical={AI_INFO_URL}
        hreflang={false}
        title={TITLE}
        description={DESCRIPTION}
        jsonLd={aiInfoJsonLd()}
      />
      <Header currentRegion="eu" dir={region.direction} />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16">
        <h1 className="text-3xl md:text-4xl font-extrabold mb-4" style={{ color: 'var(--shopli-navy)' }}>
          {TITLE}
        </h1>
        <p className="text-base leading-relaxed mb-8" style={{ color: 'var(--shopli-warm-gray)' }}>
          Every fact below is quoted from Shopli&apos;s own pages, with a link to the page that says it. Updated{' '}
          <time dateTime={AI_INFO_UPDATED}>{AI_INFO_UPDATED}</time>.
        </p>
        {groups.map(({ group, facts }) => (
          <section key={group} className="mb-10">
            <h2 className="text-xl font-bold mb-4" style={{ color: 'var(--shopli-navy)' }}>
              {group}
            </h2>
            <dl className="space-y-6">
              {facts.map((f) => (
                <div key={f.id} id={f.id}>
                  <dt className="text-lg font-bold" style={{ color: 'var(--shopli-navy)' }}>
                    {f.label}
                  </dt>
                  <dd className="mt-1 text-base leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
                    <p>{f.value}</p>
                    <blockquote cite={f.source} className="my-2 ps-4 border-s-2" style={{ borderColor: 'var(--shopli-line)' }}>
                      “{f.quote}”
                    </blockquote>
                    <p className="text-sm">
                      Source:{' '}
                      <a href={f.source} className="underline break-all">
                        {f.source}
                      </a>
                    </p>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </main>
    </>
  );
}
