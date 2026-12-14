import { test, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.ALIEXPRESS_APP_KEY = 'test-key';
process.env.ALIEXPRESS_APP_SECRET = 'test-secret';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { comparisons } from '../lib/comparisons';
import { COMPARE_SIDES, fitsSide } from '../lib/compare-sides';

// Titles as AliExpress gave them in December 2026; a language we never saw is left out. Prices of the parts and the toy
// are raised above the floor, so only the title can turn them away.
const LISTINGS: { id: string; usd: number; en: string; he?: string; de?: string }[] = [
  { id: "1005005168227301", usd: 32.99, en: "TIMEMORE French Press Coffee Press, Coffee Maker Tea Maker, 450ml, 15 Ounce, High Density Stainless Steel Mesh Heat Resistant Gl", he: "TIMEMORE צרפתי עיתונות עיתונות, מכונת קפה תה, 450ml,15 אונקיה, צפיפות גבוהה נירוסטה רשת חום עמיד זכוכית" },
  { id: "1005006288757719", usd: 12, en: "YRP Stainless Steel Reusable Coffee Metal Filter For Yuropress/Aeropress French Press Espresso Maker Filter Tools Accessories", he: "פילטר מתכת קפה הניתן לשימוש חוזר עבור yurpress/aeropress מכונת אספרסו הקש צרפתית", de: "YRP Edelstahl Wiederverwendbare Kaffee Metall Filter Für Yuropress/Aeropress Französisch Presse Espresso Maker Filter Werkzeuge Zubehör" },
  { id: "1005012052012132", usd: 575.79, en: "CAFOVO E120 Semi-automatic Coffee Machine ULKA Pump 9Bar OPV System Three Boiler with OLED Display for Home Cafe Espresso Maker", he: "CAFOVO E120 מכונת קפה חצי אוטומטית ULKA Pump 9Bar OPV System Three Boiler עם תצוגת OLED עבור בית קפה ביתי מכונת אספרסו", de: "CAFOVO E120 Halbautomatische Kaffeemaschine mit ULKA-Pumpe, 9 Bar, OPV-System, drei Boilern und OLED-Display für Zuhause und Café – Espressomaschine" },
  { id: "1005012743056355", usd: 77.39, en: "AULA F75 HE Mechanical Keyboard Support2.4G/Bluetooth/Wired Magnetic Switch Hall Effect Hot Swap 8K Polling Rate Gaming Keyboard", he: "מקלדת מכנית AULA F75 HE תומכת ב-2.4G/Bluetooth/חיבור קווי, מתגי אפקט הול מגנטיים, תמיכה בהחלפה חמה, קצב סריקה 8K, מקלדת גיימינג." },
  { id: "1005007433195377", usd: 22, en: "Outemu Silent Peach V3 Switch Lubed Silent Lemon V3 Switches Mechanical Keyboard Linear Tactile 5Pin Hot Swap PA66 Pre Lubed POM", he: "מתגי Outemu Silent Peach V3, מתגי Silent Lemon V3, מתגי מקלדת מכנית, ליניאריים, מישוריים, 5 פינים, ניתנים להחלפה חמה, PA66, משומנים מראש, POM" },
  { id: "1005007223938581", usd: 69.79, en: "Symino Office Chair With Adjustable Headrest, Armrests, Lumbar Support, Ergonomic Office Chair, Rotating Rocker Function", de: "Symino Bürostuhl mit verstellbarer Kopfstütze, Armlehnen, Lordosenstütze, ergonomischer Bürostuhl, drehbarer Wippfunktion" },
  { id: "1005006264776343", usd: 35, en: "Air Fryer Silicone Liners Air Fryer Silicone Pot Reusable Silicone Air Fryer Liners Food Safe Non Stick Air Fryer Basket Accesso", he: "ריפודי סיליקון למטגן אוויר, סיר סיליקון למטגן אוויר, ריפודי סיליקון רב פעמיים למטגן אוויר, בטוח למזון, לא נדבק, אביזר לסל של מטגן אוויר", de: "Silikon-Einsätze für Heißluftfritteusen, wiederverwendbare Silikon-Topfe für Heißluftfritteusen, lebensmittelechte, antihaftbeschichtete Körbe für Heißluftfritteusen, Zubehör" },
  { id: "1005004803929676", usd: 305.69, en: "ABIR K30 Robot Vacuum Cleaner, Auto-Empty Station, Dual Lidar, 6500PA Suction,Multi-Floor Maping, Smart Home Wet Dry Appliance", he: "שואב אבק רובוטי ABIR K30, תחנת ריקון אוטומטית, לדים כפולים, יניקה של 6500PA, מיפוי רב-קומתי, מכשיר חכם לניקוי רטוב ויבש לבית חכם" },
  { id: "4001305804975", usd: 267.67, en: "ABIR X8 Robot Vacuum Cleaner, TOF Wisdom,UV Cleaning,Multi-Floor Map,Room Custom Clean, Auto Wet Dry Vacuum Mop for Home Carpet", de: "(Aktionscode: GCC800) ABIR X8 Roboter Staubsauger, Laser System, Mehrere Etagen Karten, Zone Reinigung, beschränkt Bereich Einstellung für Home Teppich Waschen" },
  { id: "1005010687645509", usd: 60, en: "Model Sweeping Robot Automatic Home Mini Cleaning Machine USB Charging Smart Sweep Mop 5-In-1 Vacuum Cleaner New 2026", he: "דגם רובוט טאטא אוטומטי מכונת ניקוי ביתית מיני טעינת USB חכם מטאטא שואב אבק 5 ב-1 חדש 2026", de: "Modell Kehrroboter Automatische Heim-Mini-Reinigungsmaschine USB-Aufladung Smart Sweep Mop 5-in-1-Staubsauger Neu 2026" },
  { id: "1005012234740898", usd: 140.87, en: "Laresar V7 PRO 600W 65000PA Cordless Vacuum Cleaner Handheld Home Appliance Aromatherapy Function Long Hose Sofa Suction 2026 NE", de: "Laresar V7 PRO 600W 65000PA Kabelloser Staubsauger Handstaubsauger Haushaltsgerät Aromatherapie-Funktion Langer Schlauch Sofa-Sauger 2026 NE" },
];

const RATE: Record<string, number> = { USD: 1, EUR: 0.86, ILS: 3.6, GBP: 0.76 };
const realFetch = globalThis.fetch;
let asked: URLSearchParams[] = [];

globalThis.fetch = (async (input: any) => {
  const q = new URL(String(input?.url || input)).searchParams;
  asked.push(q);
  const lang = (q.get('target_language') || 'EN').toLowerCase() as 'en' | 'he' | 'de';
  const currency = q.get('target_currency') || 'USD';
  const ids = q.get('product_ids')?.split(',');
  const product = LISTINGS.filter((l) => !ids || ids.includes(l.id)).map((l) => ({
    product_id: l.id, product_title: l[lang] || l.en, target_sale_price: (l.usd * RATE[currency]).toFixed(2), target_sale_price_currency: currency,
    evaluate_rate: '96%', lastest_volume: 2000, product_main_image_url: 'https://ae01.alicdn.com/a.jpg', promotion_link: `https://s.click.aliexpress.com/e/_${l.id}`,
  }));
  const key = `${(q.get('method') || '').replace(/\./g, '_')}_response`;
  return new Response(JSON.stringify({ [key]: { resp_result: { resp_code: 200, result: { products: { product } } } } }), { status: 200 });
}) as typeof fetch;
after(() => { globalThis.fetch = realFetch; });

async function open(region: string, slug: string) {
  asked = [];
  const page = await import('../pages/[region]/compare/[slug]');
  const headers: Record<string, string> = {};
  const res = { setHeader: (k: string, v: string) => { headers[k] = v; } };
  const { props } = (await page.getServerSideProps({ params: { region, slug }, res, req: { headers: {} }, query: {} } as any)) as any;
  const html = renderToStaticMarkup(createElement(RouterContext.Provider, { value: { asPath: `/${region}/compare/${slug}`, pathname: '', query: {}, events: { on() {}, off() {} }, isReady: true } as any }, createElement(page.default as any, props)));
  return { props, html, box: html.slice(html.indexOf('data-compare-above-fold'), html.indexOf('#listings')) };
}
const ids = (items: any[]) => items.map((p) => p.id);

test('Israel: the press is found and shown with its Hebrew title, its filter and an espresso machine are not', async () => {
  const { props, box } = await open('il', 'french-press-vs-drip');
  assert.deepEqual(ids(props.prod1Items), ['1005005168227301']);
  assert.deepEqual(ids(props.prod2Items), []);
  assert.ok(box.includes('TIMEMORE צרפתי'), 'the card shows the Hebrew title');
  assert.ok(box.includes('₪118.76'), 'the card shows the shekel price');
  assert.ok(box.includes('פרנץ׳ פרס') && box.includes('מכונת קפה פילטר'));
  assert.ok(!/French Press Coffee|Drip Coffee Maker/.test(box), 'no English name on the Hebrew page');
});

test('Germany: both sides carry the German title; a toy robot is not a robot vacuum', async () => {
  const { props, box } = await open('de', 'robot-vacuum-vs-stick-vacuum');
  assert.deepEqual(ids(props.prod1Items).sort(), ['1005004803929676', '4001305804975']);
  assert.deepEqual(ids(props.prod2Items), ['1005012234740898']);
  assert.ok(box.includes('ABIR X8 Roboter Staubsauger') && box.includes('Kabelloser Staubsauger'));
});

test('key switches never stand for a keyboard, liners never for an air fryer', async () => {
  assert.deepEqual(ids((await open('il', 'mechanical-vs-membrane-keyboard')).props.prod1Items), ['1005012743056355']);
  for (const region of ['il', 'de', 'us']) {
    const { props } = await open(region, 'air-fryer-vs-oven');
    assert.deepEqual([...props.prod1Items, ...props.prod2Items], []);
  }
});

test('a side with no match keeps the same rows as its neighbour', async () => {
  const { box } = await open('il', 'french-press-vs-drip');
  const cards = box.split('data-compare-exit=').slice(1, 3);
  assert.equal(cards.length, 2);
  assert.ok(box.includes(`/il/search?q=${encodeURIComponent(COMPARE_SIDES['french-press-vs-drip'][1].keywords[0])}`), 'the search card uses words that find the product');
  for (const card of cards) {
    assert.equal((card.match(/h-16 w-16/g) || []).length, 1);
    assert.equal((card.match(/text-xs line-clamp-1/g) || []).length, 1);
    assert.equal((card.match(/text-base font-bold/g) || []).length, 1);
  }
});

test('a page asks for at most six searches and price-checks at most four listings a side', async () => {
  await open('il', 'robot-vacuum-vs-stick-vacuum');
  const count = (m: string) => asked.filter((q) => q.get('method') === m).length;
  assert.ok(count('aliexpress.affiliate.product.query') <= 6);
  assert.ok(count('aliexpress.affiliate.productdetail.get') <= 8);
  for (const s of Object.values(COMPARE_SIDES).flat()) assert.ok(s.keywords.length <= 3);
});

test('what a listing is made for is not what it is', () => {
  const [ring] = COMPARE_SIDES['ring-light-vs-softbox'];
  const item = (title: string, price = 12, currency = 'USD') => ({ title, price, currency });
  assert.equal(fitsSide(item('200cm Photography Tripod Light Stands With 1/4 Screw Head Adjustable Photo Tripod For Phone Ring Light'), ring, 'us'), false);
  assert.equal(fitsSide(item('10" 26cm Dimmable LED Ring Light Kit with Tripod'), ring, 'us'), true);
});

test('the price floor is in dollars whatever the page currency', () => {
  const [fryer] = COMPARE_SIDES['air-fryer-vs-oven'];
  const title = 'Digital Air Fryer with Viewing Window';
  assert.equal(fitsSide({ title, price: 40, currency: 'ILS' }, fryer, 'il'), false);
  assert.equal(fitsSide({ title, price: 200, currency: 'ILS' }, fryer, 'il'), true);
});

test('a smart plug for another country is not offered', () => {
  const [plug] = COMPARE_SIDES['smart-plug-vs-smart-bulb'];
  const au = { title: 'WiFi Tuya AU Plug Smart Socket, New Zealand Socket with Energy Monitor', price: 7.15, currency: 'USD' };
  const eu = { title: 'TNCE TUYA Smart Plug WiFi or Zigbee3.0 Socket EU 16A/20A Power Monitor', price: 8, currency: 'USD' };
  assert.equal(fitsSide(au, plug, 'us'), false);
  assert.equal(fitsSide(eu, plug, 'us'), false);
  assert.equal(fitsSide(eu, plug, 'de'), true);
  assert.equal(fitsSide(eu, plug, 'il'), true);
});

test('every compare without fixed listings has its rules and names in every site language', () => {
  for (const c of comparisons.filter((c) => !c.listings)) {
    assert.ok(COMPARE_SIDES[c.slug], c.slug);
    for (const side of [c.product1, c.product2]) {
      for (const lang of ['he', 'fr', 'de', 'es', 'it', 'ru']) {
        const own = side.localized?.[lang];
        assert.ok(own?.name, `${c.slug} ${side.name} ${lang}`);
        assert.equal(own!.pros.length, side.pros.length, `${c.slug} ${side.name} ${lang} pros`);
        assert.equal(own!.cons.length, side.cons.length, `${c.slug} ${side.name} ${lang} cons`);
      }
    }
  }
});

test('look-alikes that were once featured are refused', () => {
  const fits = (slug: string, side: 0 | 1, title: string, region = 'us') => fitsSide({ title, price: 60, currency: 'USD' }, COMPARE_SIDES[slug][side], region);
  assert.equal(fits('portable-monitor-vs-tablet-second-screen', 0, 'UPERFECT 360° Rotating Portable Monitor Stand Height Adjustable Vesa Desk Mount'), false);
  assert.equal(fits('portable-monitor-vs-tablet-second-screen', 0, 'Dopesplay 15.6inch Portable Monitor FHD 1080P IPS External Screen Extender Plug Play Stand Monitors for Laptop'), true);
  assert.equal(fits('french-press-vs-drip', 0, 'YRP Coffee Maker Portable Espresso Coffee Machine French Press for Car & Home Camping Travel Coffee Pot Air Press'), false);
  assert.equal(fits('french-press-vs-drip', 0, 'French Press Coffee Maker Stainless Steel Double Wall 1L'), true);
  assert.equal(fits('resistance-bands-vs-dumbbells', 1, 'Dumbbell Storage Rack 3 Tier Weight Holder for Home Gym'), false);
  const bulb = 'B22 Base UK TUYA Wifi Smart Bulb Bluetooth Lamps Led RGB';
  assert.deepEqual(['uk', 'eu', 'il'].map((r) => fits('smart-plug-vs-smart-bulb', 1, bulb, r)), [true, false, false]);
  assert.equal(fits('smart-plug-vs-smart-bulb', 1, 'Tuya WiFi Smart Bulb E27 B22 RGB', 'eu'), true);
});
