import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetOf, withinBudget, SHOPLI_MCP_TOOLS } from '../lib/shopli-mcp-tools';

test('a budget keeps only priced items at or under it; no budget keeps everything', () => {
  const items = [{ price: 5 }, { price: 20 }, { price: 20.01 }, { price: 0 }];
  assert.deepEqual(withinBudget(items, 20), [{ price: 5 }, { price: 20 }]);
  assert.equal(withinBudget(items, null).length, 4);
  assert.equal(budgetOf('20'), 20);
  for (const bad of [undefined, null, '', 'abc', 0, -3]) assert.equal(budgetOf(bad), null);
});

test('search, its alias and price drops all offer max_price', () => {
  for (const name of ['search_aliexpress_products', 'search_products', 'get_price_drops']) {
    const tool = SHOPLI_MCP_TOOLS.find((t) => t.name === name)!;
    assert.ok((tool.inputSchema as any).properties.max_price, name);
  }
});
