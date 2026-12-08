import { SITE_URL } from './seo';
import { MCP_PROTOCOL_VERSIONS, toolDescriptors, type McpServerInfo, type McpTool } from './mcp';

/**
 * Pre-connection discovery for agents: the MCP server card (SEP-2127) and the
 * AI Catalog at /.well-known/ai-catalog.json. Both are built from the live tool
 * list, so a tool added to the server shows up here without a second edit.
 */

export const MCP_PATH = '/mcp';
export const MCP_CARD_PATH = '/mcp/server-card';
export const AI_CATALOG_PATH = '/.well-known/ai-catalog.json';
export const OPENAPI_PATH = '/openapi.json';
export const LLMS_PATH = '/llms.txt';
export const API_CATALOG_PATH = '/.well-known/api-catalog';
export const SITEMAP_MD_PATH = '/sitemap.md';
export const API_CATALOG_CONTENT_TYPE = 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';
/** Registry name from server.json: reverse DNS of the host, then the server. */
export const MCP_REGISTRY_NAME = 'com.tryshopli.www/shopli';

const host = () => new URL(SITE_URL).host;
/** The registrable name without "www.", as the catalog's URNs use it. */
const domain = () => host().replace(/^www\./, '');

export function mcpServerCard(info: McpServerInfo, tools: McpTool[], description: string) {
  const endpoint = `${SITE_URL}${MCP_PATH}`;
  return {
    name: MCP_REGISTRY_NAME,
    title: info.title,
    description,
    version: info.version,
    websiteUrl: SITE_URL,
    serverInfo: { name: info.name, title: info.title, version: info.version },
    endpoint,
    transport: 'streamable-http',
    remotes: [{ type: 'streamable-http', url: endpoint }],
    protocolVersions: MCP_PROTOCOL_VERSIONS,
    authentication: { required: false },
    capabilities: {
      tools: { listChanged: false },
      ...(info.resources?.length ? { resources: { listChanged: false } } : {}),
    },
    instructions: info.instructions,
    tools: toolDescriptors(tools),
    ...(info.resources?.length
      ? { resources: info.resources.map(({ uri, name, title, description: d, mimeType }) => ({ uri, name, title, description: d, mimeType })) }
      : {}),
    documentation: `${SITE_URL}${LLMS_PATH}`,
  };
}

export function aiCatalog(displayName: string) {
  return {
    specVersion: '1.0',
    host: { displayName, identifier: `did:web:${host()}` },
    entries: [
      {
        identifier: `urn:air:${domain()}:mcp`,
        displayName: `${displayName} MCP server`,
        type: 'application/mcp-server-card+json',
        url: `${SITE_URL}${MCP_CARD_PATH}`,
      },
      {
        identifier: `urn:air:${domain()}:openapi`,
        displayName: `${displayName} price history API`,
        type: 'application/openapi+json',
        url: `${SITE_URL}${OPENAPI_PATH}`,
      },
      {
        identifier: `urn:air:${domain()}:llms`,
        displayName: `${displayName} llms.txt`,
        type: 'text/markdown',
        url: `${SITE_URL}${LLMS_PATH}`,
      },
    ],
  };
}

/**
 * RFC 9727 API catalog: an RFC 9264 linkset that names each API and points at
 * its machine-readable description, so a client can find the contract from the
 * well-known path alone.
 */
export function apiCatalog() {
  return {
    linkset: [
      {
        anchor: `${SITE_URL}/api/products`,
        'service-desc': [{ href: `${SITE_URL}${OPENAPI_PATH}`, type: 'application/openapi+json' }],
        'service-doc': [{ href: `${SITE_URL}${LLMS_PATH}`, type: 'text/markdown' }],
      },
      {
        anchor: `${SITE_URL}${MCP_PATH}`,
        'service-desc': [{ href: `${SITE_URL}${MCP_CARD_PATH}`, type: 'application/json' }],
        'service-doc': [{ href: `${SITE_URL}/agents`, type: 'text/html' }],
      },
    ],
  };
}
