import { COLLECTIONS, type CollectionDef } from './collections';
import { localCurrency } from './regions';

/**
 * Seven themes over 78 collections.
 *
 * The Categories menu listed 14 of the 78 flat, and the homepage listed all of
 * them as a wall of tiles. Both are the same problem: 50 of the 78 are beauty
 * niches (skincare-routine, gua-sha-facial, eyelash-serum, …), so a shopper
 * looking for a lamp scrolled through half a cosmetics catalogue to find one.
 *
 * Grouping rather than cutting, deliberately: this is an SEO-driven site and
 * every collection page earns its own traffic, so hiding 70 of them would delete
 * 70 internal links to save a menu. A theme is one more click, not one fewer
 * page, and /[region]/collections is a real hub that links all of them.
 *
 * Membership is explicit rather than inferred from keywords: a fuzzy matcher
 * would silently drop a new collection into "other" and nobody would notice.
 * The test asserts every collection belongs to exactly one theme, so adding a
 * collection without placing it fails the build instead.
 */

export interface Theme {
  key: string;
  icon: string;
  name: Record<string, string>;
  slugs: string[];
}

export const THEMES: Theme[] = [
  {
    key: 'skin-body',
    icon: 'sun',
    name: { en: 'Skin & Body', he: 'עור וגוף', fr: 'Peau & Corps', de: 'Haut & Körper', es: 'Piel y Cuerpo', it: 'Pelle e Corpo', ru: 'Кожа и тело' },
    slugs: [
      'skincare-routine', 'korean-skincare', 'anti-aging', 'acne-care', 'facial-tools',
      'face-masks', 'gua-sha-facial', 'facial-cleansing', 'sun-care', 'sleep-beauty',
      'eco-beauty', 'beauty-supplements', 'tanning-bronzing', 'body-butter', 'bath-body',
      'spa-at-home', 'shower-gadgets', 'hand-care', 'foot-care', 'oral-care', 'teeth-whitening',
    ],
  },
  {
    key: 'makeup-nails',
    icon: 'heart',
    name: { en: 'Makeup & Nails', he: 'איפור וציפורניים', fr: 'Maquillage & Ongles', de: 'Make-up & Nägel', es: 'Maquillaje y Uñas', it: 'Trucco e Unghie', ru: 'Макияж и ногти' },
    slugs: [
      'makeup-essentials', 'makeup-brushes', 'eye-makeup', 'lip-care', 'false-lashes',
      'makeup-organizers', 'cosmetic-bags', 'nail-care', 'manicure-pedicure', 'gel-nails',
      'nail-art', 'eyebrow-care', 'eyelash-serum',
    ],
  },
  {
    key: 'hair-grooming',
    icon: 'fashion',
    name: { en: 'Hair & Grooming', he: 'שיער וטיפוח', fr: 'Cheveux & Soins', de: 'Haare & Pflege', es: 'Cabello y Cuidado', it: 'Capelli e Cura', ru: 'Волосы и уход' },
    slugs: [
      'hair-styling', 'hair-growth', 'curly-hair', 'hair-accessories', 'hair-coloring',
      'wigs-extensions', 'scalp-care', 'mens-grooming', 'beard-care', 'shavers-trimmers',
      'body-hair-removal', 'waxing-kit', 'ipl-hair-removal',
    ],
  },
  {
    key: 'fragrance',
    icon: 'moon',
    name: { en: 'Fragrance & Wellness', he: 'ניחוחות ורוגע', fr: 'Parfums & Bien-être', de: 'Duft & Wohlbefinden', es: 'Fragancia y Bienestar', it: 'Profumi e Benessere', ru: 'Ароматы и релакс' },
    slugs: ['perfume-fragrance', 'fragrance-oils', 'aromatherapy', 'essential-oils', 'desk-wellness'],
  },
  {
    key: 'home',
    icon: 'home',
    name: { en: 'Home & Kitchen', he: 'בית ומטבח', fr: 'Maison & Cuisine', de: 'Haus & Küche', es: 'Hogar y Cocina', it: 'Casa e Cucina', ru: 'Дом и кухня' },
    slugs: [
      'kitchen', 'home-bar', 'lighting', 'smart-home', 'sleep-sanctuary', 'zero-waste',
      'balcony-garden', 'microgreens', 'tea-ceremony', 'coffee-ritual', 'home-office', 'dorm-room',
      'clean-air-and-humidity', 'cozy-winter-wear', 'heated-gear',
    ],
  },
  {
    key: 'tech',
    icon: 'bulb',
    name: { en: 'Tech & Gaming', he: 'טכנולוגיה וגיימינג', fr: 'Tech & Gaming', de: 'Technik & Gaming', es: 'Tecnología y Gaming', it: 'Tech e Gaming', ru: 'Техника и игры' },
    slugs: [
      'wireless-audio', 'phone-accessories', 'gaming-gear', 'gadgets-under-10',
      'content-creator', 'maker-lab', 'car', 'instant-camera-gifts',
    ],
  },
  {
    key: 'outdoors',
    icon: 'package',
    name: { en: 'Out & About', he: 'בחוץ ובדרכים', fr: 'Sorties & Voyages', de: 'Unterwegs', es: 'Aire Libre', it: 'Fuori Casa', ru: 'В дорогу и на природу' },
    slugs: [
      'travel', 'camping', 'home-gym', 'pet', 'summer-essentials', 'back-to-school',
      'halloween', 'jewelry-making', 'advent-and-stocking-stuffers',
    ],
  },
];

export interface ThemeGroup extends Theme {
  // icon is `string | null`, never undefined: these groups are passed straight
  // through getServerSideProps, and Next refuses to serialize undefined.
  collections: Array<{ slug: string; name: string; icon: string | null }>;
}

const collectionName = (c: CollectionDef, lang: string) =>
  (c.name || c.tag || {})[lang] || (c.name || c.tag || {}).en || c.slug;

/** Themes with their collections resolved and localized, empty themes dropped. */
export function getThemeGroups(lang = 'en', region = 'eu'): ThemeGroup[] {
  return THEMES.map((t) => ({
    ...t,
    collections: t.slugs
      .map((slug) => COLLECTIONS.find((c) => c.slug === slug))
      .filter((c): c is CollectionDef => Boolean(c))
      .map((c) => ({ slug: c.slug, name: localCurrency(collectionName(c, lang), region), icon: c.icon ?? null })),
  })).filter((t) => t.collections.length > 0);
}

export function themeName(key: string, lang = 'en'): string {
  const t = THEMES.find((x) => x.key === key);
  return t ? t.name[lang] || t.name.en : key;
}

/** The theme a collection belongs to, for breadcrumbs on a collection page. */
export function themeForCollection(slug: string): Theme | undefined {
  return THEMES.find((t) => t.slugs.includes(slug));
}
