import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientFamily, mcpRequestEvents } from '../lib/agent-telemetry';

test('client family: assistants by name, runtimes, else the first token', () => {
  assert.equal(clientFamily('openai-mcp/1.0.0'), 'chatgpt');
  assert.equal(clientFamily('Claude-User/1.0'), 'claude');
  assert.equal(clientFamily('Cursor/2.1 (darwin arm64)'), 'cursor');
  assert.equal(clientFamily('python-httpx/0.27'), 'python');
  assert.equal(clientFamily('node'), 'node');
  assert.equal(clientFamily('Acme-Agent/3'), 'acme-agent');
  assert.equal(clientFamily(undefined), 'none');
});

test('one event per request: tool, region, success and result count; no query or link', () => {
  const body = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', clientInfo: { name: 'openai-mcp', version: '1.0.0' } } },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'search_products', arguments: { query: 'secret gift for my partner', region: 'il' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 3, method: 'ping' },
  ];
  const out = [
    { jsonrpc: '2.0', id: 1, result: {} },
    { jsonrpc: '2.0', id: 2, result: { structuredContent: { ok: true, products: [{}, {}, {}] }, isError: false } },
    { jsonrpc: '2.0', id: 3, result: {} },
  ];
  const events = mcpRequestEvents(body, out, 'openai-mcp/1.0.0');
  assert.deepEqual(events.map((e) => e.props.method), ['initialize', 'tools/call']);
  assert.equal(events[0].props.client, 'openai-mcp');
  assert.deepEqual(
    { tool: events[1].props.tool, region: events[1].props.region, ok: events[1].props.ok, results: events[1].props.results, family: events[1].props.client_family },
    { tool: 'search_products', region: 'il', ok: true, results: 3, family: 'chatgpt' }
  );
  assert.doesNotMatch(JSON.stringify(events), /secret gift/);
  const failed = mcpRequestEvents({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'get_product' } }, { jsonrpc: '2.0', id: 9, result: { isError: true } }, 'node');
  assert.equal(failed[0].props.ok, false);
});
