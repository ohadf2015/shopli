import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getCleanTitles, readCleanTitles, saveCleanTitles, titleProblem } from '../lib/clean-titles';
import type { Pick, PickReason } from '../lib/picks';
import { buildPinterestFeed } from '../lib/pinterest-feed';
import { buildPickPost } from '../lib/telegram';

const GLOVES = 'Guantes calentados por USB, guantes térmicos eléctricos de esquí recargables, guantes de lujo cálidos de invierno';
const CLIPS = "20 pezzi clip per cavi avvolgicavo in silicone clip per cavi rotondi supporto per l'auto";
const LAMP = 'TNCE Tuya Presa Intelligente WiFi o Zigbee3.0 EU 16/20A, Monitoraggio Consumo, ideale per la casa';

function pick(over: Partial<Pick> = {}): Pick {
  return {
    productId: '1', title: GLOVES, price: 16.19, currency: 'EUR', imageUrl: 'https://ae01.alicdn.com/x.jpg', rating: 96, volume: 4000, category: 'Invierno',
    reason: 'bestseller' as PickReason, score: 80, perDay: 50, recentPerDay: 50, surge: 1, spanDays: 14, priceNow: 16.19, priceMedian: 16.19, dropPct: 0, asOf: '2026-12-25', ...over,
  };
}

test('a name made only of the listing’s own words, with its product type, is accepted', () => {
  assert.equal(titleProblem('es', 'Guantes térmicos eléctricos de esquí', 'guantes', GLOVES), null);
  assert.equal(titleProblem('es', 'Guante térmico para invierno', 'guantes', GLOVES), null, 'singular and gender may change');
  assert.equal(titleProblem('it', 'Clip in silicone per cavo', 'clip', CLIPS), null);
  assert.equal(titleProblem('it', 'Presa intelligente WiFi TNCE Tuya', 'presa', LAMP), null);
});

test('a name that loses the product type or adds a claim is turned away', () => {
  const es = (title: unknown, type: unknown = 'guantes') => titleProblem('es', title, type, GLOVES);
  assert.equal(es('Térmicos eléctricos de esquí'), 'product type missing');
  assert.equal(es('Eléctricos de esquí recargables', 'esquí'), 'type does not open the listing');
  assert.equal(es('Guantes térmicos impermeables'), 'not in the listing: impermeables');
  assert.equal(es('Guantes sin cables de esquí'), 'not in the listing: sin');
  assert.equal(es('Guantes de lujo de esquí'), 'sales word: lujo');
  assert.equal(titleProblem('it', 'Presa ideale per la casa', 'presa', LAMP), 'sales word: ideale');
  assert.equal(titleProblem('it', 'Presa intelligente Zigbee4', 'presa', LAMP), 'not in the listing: zigbee4');
  assert.equal(titleProblem('it', '20 pezzi clip per cavi', 'clip', CLIPS), 'pack count or size');
  assert.equal(es('Guantes, térmicos'), 'punctuation');
  assert.equal(es('Guantes térmicos de'), 'cut off');
  assert.equal(es('Guantes'), 'length');
  assert.equal(es(null), 'no title or type');
  assert.equal(titleProblem('es', 'Guantes térmicos', undefined, GLOVES), 'no title or type');
});

/** A stand-in for the table: keeps rows by product and language. */
function fakeTable() {
  const rows: Array<{ product_id: string; lang: string; title: string; source_title: string }> = [];
  const sql = async (parts: TemplateStringsArray, ...v: any[]) => {
    const q = parts.join('?');
    if (/INSERT INTO clean_titles/.test(q)) {
      const [lang, ids, titles, sources] = v;
      ids.forEach((id: string, i: number) => {
        const at = rows.findIndex((r) => r.product_id === id && r.lang === lang);
        rows.splice(at < 0 ? rows.length : at, 1, { product_id: id, lang, title: titles[i], source_title: sources[i] });
      });
    }
    return /SELECT product_id/.test(q) ? rows.filter((r) => r.lang === v[0] && v[1].includes(r.product_id)) : [];
  };
  return { sql, rows };
}

test('names are kept per language and dropped once the seller changes the listing', async () => {
  const { sql } = fakeTable();
  await saveCleanTitles('es', [{ id: '1', title: 'Guantes térmicos', sourceTitle: GLOVES }], sql);
  await saveCleanTitles('it', [{ id: '1', title: 'Guanti termici', sourceTitle: 'Guanti' }], sql);
  assert.equal((await getCleanTitles('es', [pick()], sql)).get('1'), 'Guantes térmicos');
  assert.equal((await getCleanTitles('it', [pick()], sql)).size, 0);
  assert.equal((await getCleanTitles('es', [pick({ title: 'Otra cosa' })], sql)).size, 0);
  assert.equal((await getCleanTitles('fr', [pick()], sql)).size, 0);
});

test('without the table a page falls back to the seller’s titles, and the job hears about it', async () => {
  const missing = async () => { throw new Error('relation "clean_titles" does not exist'); };
  const read = getCleanTitles('es', [pick()], missing);
  assert.equal((await read).size, 0);
  await assert.rejects(readCleanTitles('es', [pick()], missing), /does not exist/);
});

test('the Telegram post and the pin show the cleaned name whole, or the seller’s title without one', () => {
  const name = 'Guantes térmicos eléctricos para esquí';
  assert.match(buildPickPost('es', pick(), { title: name }).caption, /<b>Guantes térmicos eléctricos para esquí<\/b>/);
  assert.match(buildPickPost('es', pick()).caption, /<b>Guantes calentados por USB<\/b>/);
  const feed = buildPinterestFeed('es', [pick(), pick({ productId: '2' })], new Map([['1', name]]));
  assert.deepEqual([...feed.matchAll(/<item>\s*<title>(.*?)<\/title>/g)].map((m) => m[1]), [name, 'Guantes calentados por USB']);
});

/** Runs the job with fixed picks, a stand-in table and a model that gives `reply`. */
async function run(reply: (prompt: string) => Response, { query = {}, had = [] as string[], broken = '' } = {}) {
  const picks = require('../lib/picks');
  const log = require('../lib/telegram-log');
  const store = require('../lib/clean-titles');
  const saved = { read: picks.readPickCandidates, sent: log.sentLately, have: store.readCleanTitles, save: store.saveCleanTitles, fetch: globalThis.fetch, timer: globalThis.setTimeout, env: process.env, error: console.error };
  const kept: string[] = [];
  const asked: string[] = [];
  process.env = { ...saved.env, CRON_SECRET: 's', AI_GATEWAY_API_KEY: 'k' };
  delete process.env.DATABASE_URL;
  delete process.env.NEON_DATABASE_URL;
  delete process.env.OPENROUTER_API_KEY;
  picks.readPickCandidates = async (region: string) => {
    if (region === broken) throw new Error('picks table not reachable');
    return region === 'es' ? [pick()] : [pick({ productId: '2', title: CLIPS })];
  };
  log.sentLately = async () => new Set();
  store.readCleanTitles = async (_: string, items: Pick[]) => new Map(items.filter((i) => had.includes(i.productId)).map((i) => [i.productId, 'x']));
  store.saveCleanTitles = async (lang: string, rows: Array<{ title: string }>) => { kept.push(...rows.map((r) => `${lang}: ${r.title}`)); };
  console.error = () => undefined;
  globalThis.setTimeout = ((f: () => void) => saved.timer(f, 0)) as typeof setTimeout;
  globalThis.fetch = (async (_: string, init: any) => {
    const prompt = JSON.parse(init.body).messages[0].content;
    asked.push(prompt);
    return reply(prompt);
  }) as any;
  let status = 0;
  let body: any;
  const res: any = { setHeader() {}, status: (s: number) => { status = s; return res; }, json: (b: unknown) => { body = b; return res; } };
  try {
    await require('../pages/api/cron/clean-titles').default({ headers: { authorization: 'Bearer s' }, query }, res);
  } finally {
    picks.readPickCandidates = saved.read;
    log.sentLately = saved.sent;
    store.readCleanTitles = saved.have;
    store.saveCleanTitles = saved.save;
    globalThis.fetch = saved.fetch;
    globalThis.setTimeout = saved.timer;
    process.env = saved.env;
    console.error = saved.error;
  }
  return { status, body, kept, asked };
}

const said = (rows: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: '```json\n' + JSON.stringify(rows) + '\n```' } }] }));
const good = (prompt: string) =>
  said(prompt.includes('Italian') ? [{ id: '2', type: 'clip', title: 'Clip in silicone per cavi' }] : [{ id: '1', type: 'guantes', title: 'Guantes térmicos de esquí' }]);

test('the job names the day’s picks in both languages, once', async () => {
  const first = await run(good);
  assert.equal(first.status, 200);
  assert.deepEqual(first.kept, ['es: Guantes térmicos de esquí', 'it: Clip in silicone per cavi']);
  const again = await run(good, { had: ['1', '2'] });
  assert.deepEqual([again.status, again.asked.length], [200, 0]);
  const dry = await run(good, { query: { dry: '1' } });
  assert.deepEqual([dry.kept, dry.body.results.es.names[0].title], [[], 'Guantes térmicos de esquí']);
});

test('a name the check turns away is not saved and does not fail the run', async () => {
  const { status, kept, body } = await run(() => said([{ id: '1', type: 'guantes', title: 'Guantes impermeables' }, { id: '2', type: 'clip', title: 'Clip magnetiche' }]));
  assert.deepEqual([status, kept], [200, []]);
  assert.equal(body.results.es.rejected[0].why, 'not in the listing: impermeables');
});

test('a model that never answers fails the run, and one language failing leaves the other', async () => {
  const silent = await run(() => new Response('{"error":{"message":"429"}}', { status: 429 }));
  assert.equal(silent.status, 500);
  assert.equal(silent.body.results.it.unanswered, 1);
  const half = await run(good, { broken: 'es' });
  assert.equal(half.status, 500);
  assert.match(half.body.results.es.error, /not reachable/);
  assert.deepEqual(half.kept, ['it: Clip in silicone per cavi']);
});
