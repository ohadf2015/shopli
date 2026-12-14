/** What the early finds page sends to the browser: one region, one language, no raw record. */
import { byStage, signalsOf, stageOf, type EarlyFind, type EarlyLang, type EarlyStage, type Signals } from './early';

export interface EarlyCard {
  term: string;
  name: string;
  what: string;
  stage: EarlyStage;
  foundOn: string;
  sites: number;
  clips: number;
  clipViews: number;
  topClip: string | null;
  perDay: number | null;
  orders: number;
  signals: Signals;
  history: Array<{ day: string; views: number }>;
  productId: string;
  images: string[];
  price: number;
  trendSlug: string | null;
}

const titled = (name: string, lang: string) => {
  const n = lang === 'en' || lang === 'de' ? name.replace(/\bai\b/gi, 'AI') : name;
  return n.charAt(0).toLocaleUpperCase(lang) + n.slice(1);
};

/** Finds with a listing to show in this region, the ones picking up first. `livePages` are the region's live trend pages by topic. */
export function earlyCards(finds: EarlyFind[], region: string, lang: EarlyLang, livePages: Map<string, string> = new Map()): EarlyCard[] {
  return finds
    .filter((f) => f.listings[region]?.length && f.readings.length)
    .map((f) => {
      const listings = f.listings[region];
      const last = f.readings[f.readings.length - 1];
      return {
        term: f.term,
        name: titled(f.names[lang], lang),
        what: f.what[lang],
        stage: stageOf(f),
        foundOn: f.foundOn,
        sites: new Set(f.sources.map((s) => s.site)).size,
        clips: last.clips,
        clipViews: last.clipViews,
        topClip: last.clips ? f.topClip?.url ?? null : null,
        perDay: last.perDay,
        orders: listings.reduce((n, l) => n + l.volume, 0),
        signals: signalsOf(f.readings),
        history: f.readings.slice(-30).map((r) => ({ day: r.day, views: r.clipViews })),
        productId: listings[0].id,
        images: listings.slice(0, 3).map((l) => l.imageUrl),
        price: Math.min(...listings.map((l) => l.price)),
        trendSlug: livePages.get(f.term) ?? null,
      };
    })
    .sort(byStage);
}
