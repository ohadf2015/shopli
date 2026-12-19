import type { GetStaticProps } from 'next';
import Header from '../components/Header';
import SeoHead from '../components/SeoHead';
import { SITE_URL, articleJsonLd } from '../lib/seo';
import { collectionByline } from '../lib/collection-content';
import { getRegion } from '../lib/regions';
import { SHOPLI_MCP_TOOLS } from '../lib/shopli-mcp-tools';
import { AI_CATALOG_PATH, LLMS_PATH, MCP_CARD_PATH, MCP_PATH, OPENAPI_PATH } from '../lib/agent-discovery';

const TITLE = 'Shopli for AI agents: MCP server and API';
const DESCRIPTION =
  'Connect an AI assistant to Shopli: an MCP server and a JSON API that check whether an AliExpress price is a real deal, compare products, prepare an order with buy links and estimate Israel import tax. No key needed.';

const PUBLISHED = '2026-11-30';

interface Props {
  tools: { name: string; title: string; description: string }[];
}

/** The tool list comes from the MCP server itself, so this page changes when a tool does. */
export const getStaticProps: GetStaticProps<Props> = async () => ({
  props: { tools: SHOPLI_MCP_TOOLS.map(({ name, title, description }) => ({ name, title, description })) },
});

const ink = { color: 'var(--shopli-navy)' };
const gray = { color: 'var(--shopli-warm-gray)' };

export default function AgentsPage({ tools }: Props) {
  const region = getRegion('eu');
  const url = `${SITE_URL}/agents`;
  const byline = collectionByline(PUBLISHED, 'en');
  const mcpUrl = `${SITE_URL}${MCP_PATH}`;
  const files = [
    { href: MCP_CARD_PATH, label: 'MCP server card', what: 'name, endpoint, transport and every tool, as JSON' },
    { href: OPENAPI_PATH, label: 'OpenAPI contract', what: 'the JSON endpoints, their parameters and responses' },
    { href: LLMS_PATH, label: 'llms.txt', what: 'an index of the guides, comparisons and tools on this site' },
    { href: AI_CATALOG_PATH, label: 'AI catalog', what: 'the three files above in one list' },
  ];

  return (
    <>
      <SeoHead
        region="eu"
        path="/agents"
        canonical={url}
        hreflang={false}
        title={TITLE}
        description={DESCRIPTION}
        jsonLd={{ ...articleJsonLd({ headline: TITLE, description: DESCRIPTION, url, datePublished: PUBLISHED }), '@type': 'TechArticle' }}
      />
      <Header currentRegion="eu" dir={region.direction} />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16">
        <h1 className="text-3xl md:text-4xl font-extrabold mb-4" style={ink}>
          {TITLE}
        </h1>
        <p className="text-sm font-semibold mb-4" style={gray}>
          <time dateTime={byline.iso}>{byline.text}</time>
        </p>
        <p className="text-base leading-relaxed mb-6" style={gray}>
          The MCP server speaks Streamable HTTP at <code>{mcpUrl}</code>. It is read-only and needs no key. In assistants that show MCP Apps, results appear as product cards with a buy button. To add it to Claude Code:
        </p>
        <pre className="text-sm p-4 mb-8 overflow-x-auto rounded-lg" style={{ background: 'var(--shopli-warm-card)', ...ink }}>
          <code className="language-bash">{`claude mcp add --transport http shopli ${mcpUrl}`}</code>
        </pre>

        <h2 className="text-xl font-bold mb-3" style={ink}>
          Tools
        </h2>
        <dl className="space-y-4 mb-8">
          {tools.map((t) => (
            <div key={t.name}>
              <dt className="font-bold" style={ink}>
                <code>{t.name}</code>
              </dt>
              <dd className="mt-1 text-sm leading-relaxed" style={gray}>
                {t.description}
              </dd>
            </div>
          ))}
        </dl>

        <h2 className="text-xl font-bold mb-3" style={ink}>
          Files for agents
        </h2>
        <ul className="space-y-2 mb-8 text-sm" style={gray}>
          {files.map((f) => (
            <li key={f.href}>
              <a href={f.href} className="underline font-semibold" style={ink}>
                {f.label}
              </a>
              : {f.what}.
            </li>
          ))}
        </ul>

        <p className="text-sm leading-relaxed" style={gray}>
          To buy for someone, open a product's buy link in the browser where they will pay, theirs or the one you drive for them: AliExpress credits the purchase to the browser that arrived through it. Shopli is an AliExpress affiliate and earns a commission on purchases made through its links.
        </p>
      </main>
    </>
  );
}
