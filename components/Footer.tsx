import { deskRobotPath, isDeskRobotRegion } from '../lib/desk-robots';
import { popcornPath } from '../lib/popcorn-path';
import { NAV_LABELS } from '../lib/nav-labels';
import Link from 'next/link';
import { getRegion, RegionCode } from '../lib/regions';
import Fold from './Fold';
import { leadAndRest } from '../lib/lead';
import { BRAND_PROFILES } from '../lib/seo';
import { telegramInvite } from '../lib/telegram-invite';
import Icon from './icons';

type Lang = 'he' | 'en' | 'fr' | 'de' | 'es' | 'it' | 'ru';

/**
 * FTC 16 CFR Part 255 requires the affiliate relationship to be disclosed
 * "clearly and conspicuously" — every page carries a sponsored outbound link,
 * so the disclosure lives in the footer rather than on one buried page.
 */
const DISCLOSURE: Record<Lang, string> = {
  en: 'Shopli is an AliExpress affiliate. When you buy through a link on this site we may earn a commission, at no extra cost to you. Shopli is an independent site, not endorsed by AliExpress. That commission never changes which products we show or how we rank them.',
  he: 'שופלי מרוויחה עמלה מאליאקספרס כשאתם קונים דרך קישור באתר, בלי עלות נוספת לכם. שופלי היא אתר עצמאי ואינה פועלת מטעם אליאקספרס. העמלה לא משפיעה על המוצרים שאנחנו מציגים ולא על סדר הדירוג.',
  fr: 'Shopli est un affilié AliExpress. Si vous achetez via un lien de ce site, nous pouvons percevoir une commission, sans surcoût pour vous. Shopli est un site indépendant et n\'agit pas au nom d\'AliExpress. Cette commission ne modifie jamais les produits affichés ni leur classement.',
  de: 'Wenn du über einen Link auf dieser Seite bei AliExpress kaufst, erhalten wir unter Umständen eine Provision, ohne Mehrkosten für dich. Shopli ist eine unabhängige Website und handelt nicht im Auftrag von AliExpress. Die Provision beeinflusst weder unsere Produktauswahl noch das Ranking.',
  es: 'Shopli es afiliado de AliExpress. Si compras a través de un enlace de este sitio podemos recibir una comisión, sin coste adicional para ti. Shopli es un sitio independiente y no actúa en nombre de AliExpress. Esa comisión nunca cambia qué productos mostramos ni cómo los ordenamos.',
  it: 'Shopli è affiliato AliExpress. Se acquisti tramite un link di questo sito potremmo ricevere una commissione, senza costi aggiuntivi per te. Shopli è un sito indipendente e non agisce per conto di AliExpress. La commissione non influenza i prodotti mostrati né il loro ordine.',
  ru: 'Если вы покупаете на AliExpress по ссылке с этого сайта, мы можем получить комиссию без дополнительных затрат для вас. Shopli — независимый сайт и не действует от имени AliExpress. Комиссия не влияет на то, какие товары мы показываем и как их ранжируем.',
};

/** How picks are made — an E-E-A-T signal, and the honest answer to "why trust this list?". */
const METHOD: Record<Lang, string> = {
  en: 'Every pick starts from live AliExpress data — current price, rating and order volume — not from a paid placement. Prices and stock change on AliExpress; always check the product page before you buy.',
  he: 'כל בחירה מתחילה מנתונים חיים של אליאקספרס — מחיר עדכני, דירוג וכמות הזמנות — ולא מקידום בתשלום. מחירים ומלאי משתנים באליאקספרס; תמיד בדקו בעמוד המוצר לפני קנייה.',
  fr: 'Chaque sélection part de données AliExpress en direct — prix actuel, note et volume de commandes — jamais d\'un placement payant. Les prix et stocks changent sur AliExpress : vérifiez la fiche produit avant d\'acheter.',
  de: 'Jede Empfehlung basiert auf Live-Daten von AliExpress — aktueller Preis, Bewertung und Bestellvolumen — nicht auf bezahlter Platzierung. Preise und Verfügbarkeit ändern sich; prüfe die Produktseite vor dem Kauf.',
  es: 'Cada selección parte de datos en vivo de AliExpress — precio actual, valoración y volumen de pedidos — nunca de una colocación pagada. Los precios y el stock cambian: comprueba la página del producto antes de comprar.',
  it: 'Ogni scelta parte da dati AliExpress in tempo reale — prezzo attuale, valutazione e volume di ordini — mai da un posizionamento a pagamento. Prezzi e disponibilità cambiano: controlla la pagina prodotto prima di acquistare.',
  ru: 'Каждая подборка строится на актуальных данных AliExpress — текущая цена, рейтинг и количество заказов, — а не на платном размещении. Цены и наличие меняются: проверьте страницу товара перед покупкой.',
};

const T: Record<Lang, Record<string, string>> = {
  en: {
    explore: 'Explore',
    trending: 'Trending',
    compare: 'Compare',
    guides: 'Buying guides',
    deals: 'Deals',
    wishlist: 'Wishlist',
    about: 'About Shopli',
    how: 'How we pick',
    disclosure: 'Affiliate disclosure',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    contact: 'Contact',
    facts: 'AI info',
    agents: 'For AI assistants: MCP server',
    tm: "AliExpress is a trademark of Alibaba Group. Shopli is not affiliated with or endorsed by Alibaba Group beyond its public affiliate programme.",
  },
  he: {
    explore: 'לגלוש',
    trending: 'חם עכשיו',
    compare: 'השוואה',
    guides: 'מדריכי קנייה',
    deals: 'מבצעים',
    wishlist: 'מועדפים',
    about: 'על שופלי',
    how: 'איך אנחנו בוחרים',
    disclosure: 'גילוי נאות',
    privacy: 'מדיניות פרטיות',
    terms: 'תנאי השימוש',
    contact: 'צור קשר',
    facts: 'עובדות',
    agents: 'לעוזרי בינה מלאכותית: שרת MCP',
    tm: "AliExpress היא סימן מסחרי של Alibaba Group. שופלי אינה קשורה ל-Alibaba Group ואינה פועלת מטעמה, מלבד השתתפות בתוכנית השותפים הציבורית שלה.",
  },
  fr: {
    explore: 'Explorer',
    trending: 'Tendances',
    compare: 'Comparer',
    guides: 'Guides d\'achat',
    deals: 'Offres',
    wishlist: 'Favoris',
    about: 'À propos',
    how: 'Comment nous choisissons',
    disclosure: 'Divulgation d\'affiliation',
    privacy: 'Politique de confidentialité',
    terms: 'Conditions d\'utilisation',
    contact: 'Nous contacter',
    facts: 'Faits',
    agents: 'Pour les assistants IA : serveur MCP',
    tm: "AliExpress est une marque d'Alibaba Group. Shopli n'est ni affilié à Alibaba Group ni approuvé par lui, en dehors de son programme d'affiliation public.",
  },
  de: {
    explore: 'Entdecken',
    trending: 'Trends',
    compare: 'Vergleichen',
    guides: 'Kaufratgeber',
    deals: 'Angebote',
    wishlist: 'Merkliste',
    about: 'Über Shopli',
    how: 'So wählen wir aus',
    disclosure: 'Affiliate-Hinweis',
    privacy: 'Datenschutzerklärung',
    terms: 'Nutzungsbedingungen',
    contact: 'Kontakt',
    facts: 'Fakten',
    agents: 'Für KI-Assistenten: MCP-Server',
    tm: "AliExpress ist eine Marke der Alibaba Group. Shopli ist mit der Alibaba Group nicht verbunden und wird von ihr nicht unterstützt, abgesehen von ihrem öffentlichen Partnerprogramm.",
  },
  es: {
    explore: 'Explorar',
    trending: 'Tendencias',
    compare: 'Comparar',
    guides: 'Guías de compra',
    deals: 'Ofertas',
    wishlist: 'Favoritos',
    about: 'Sobre Shopli',
    how: 'Cómo elegimos',
    disclosure: 'Divulgación de afiliación',
    privacy: 'Política de privacidad',
    terms: 'Términos de servicio',
    contact: 'Contacto',
    facts: 'Datos',
    agents: 'Para asistentes de IA: servidor MCP',
    tm: "AliExpress es una marca de Alibaba Group. Shopli no está vinculado a Alibaba Group ni cuenta con su respaldo, más allá de su programa público de afiliados.",
  },
  it: {
    explore: 'Esplora',
    trending: 'Di tendenza',
    compare: 'Confronta',
    guides: 'Guide all\'acquisto',
    deals: 'Offerte',
    wishlist: 'Preferiti',
    about: 'Chi siamo',
    how: 'Come scegliamo',
    disclosure: 'Informativa affiliazione',
    privacy: 'Politica sulla privacy',
    terms: 'Termini di servizio',
    contact: 'Contatti',
    facts: 'Fatti',
    agents: 'Per assistenti IA: server MCP',
    tm: "AliExpress è un marchio di Alibaba Group. Shopli non è affiliato ad Alibaba Group né da essa approvato, al di là del suo programma di affiliazione pubblico.",
  },
  ru: {
    explore: 'Обзор',
    trending: 'В тренде',
    compare: 'Сравнить',
    guides: 'Гиды по покупкам',
    deals: 'Скидки',
    wishlist: 'Избранное',
    about: 'О Shopli',
    how: 'Как мы выбираем',
    disclosure: 'Партнёрское раскрытие',
    privacy: 'Политика конфиденциальности',
    terms: 'Условия обслуживания',
    contact: 'Контакты',
    facts: 'Факты',
    agents: 'Для ИИ-ассистентов: MCP-сервер',
    tm: "AliExpress — товарный знак Alibaba Group. Shopli не связан с Alibaba Group и не одобрен ею, кроме участия в её открытой партнёрской программе.",
  },
};

export default function Footer({ currentRegion }: { currentRegion: RegionCode | string }) {
  const region = getRegion(currentRegion);
  const lang = (region.lang || 'en') as Lang;
  const rtl = region.direction === 'rtl';
  const t = T[lang] || T.en;
  const base = `/${region.code}`;
  const invite = telegramInvite(region);

  const links = [
    { href: `${base}/winter`, label: NAV_LABELS.winter[lang] },
    { href: `${base}/gifts`, label: NAV_LABELS.gifts[lang] },
    { href: `${base}/trending`, label: t.trending },
    { href: `${base}/compare`, label: t.compare },
    { href: `${base}/blog`, label: t.guides },
    { href: `/deals?region=${currentRegion}`, label: t.deals },
    ...(region.code === 'il' ? [{ href: '/landed', label: 'מחשבון מע״מ ומכס' }] : []),
    { href: `${base}/wishlist`, label: t.wishlist },
    { href: popcornPath(region.code), label: NAV_LABELS.popcorn[lang] },
    ...(isDeskRobotRegion(region.code) ? [{ href: deskRobotPath(region.code), label: NAV_LABELS.deskRobots[lang === 'he' ? 'he' : 'en'] }] : []),
  ];

  const legalLinks = [
    { href: `${base}/about`, label: t.about },
    { href: `${base}/privacy`, label: t.privacy },
    { href: `${base}/terms`, label: t.terms },
    { href: `${base}/contact`, label: t.contact },
    { href: '/ai-info', label: t.facts },
    { href: '/agents', label: t.agents },
  ];

  return (
    <footer
      className="mt-16"
      style={{ background: 'var(--shopli-warm-card)', borderTop: '1px solid var(--shopli-line)' }}
      dir={rtl ? 'rtl' : 'ltr'}
    >
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <Link href={base} className="inline-flex items-center gap-2 font-extrabold text-lg" style={{ color: 'var(--shopli-navy)' }}>
              Shopli
            </Link>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
              {leadAndRest(region.meta.description)[0]}
            </p>
            {invite?.footer && (
              <div className="mt-4 flex flex-col items-start gap-2 text-sm">
                <p className="m-0 leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {invite.footer}
                </p>
                <a href={invite.url} target="_blank" rel="noopener" data-cta="footer_telegram_invite" className="btn-secondary">
                  <Icon name="telegram" size={16} />
                  {invite.join}
                </a>
              </div>
            )}
          </div>

          <nav aria-label={t.explore}>
            <h2 className="text-sm font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
              {t.explore}
            </h2>
            <ul className="space-y-2">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm hover:underline" style={{ color: 'var(--shopli-warm-gray)' }}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <Fold label={t.how}><p>{METHOD[lang] || METHOD.en}</p></Fold>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#141414]">
          <h2 className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--shopli-navy)' }}>
            {lang === 'en' ? 'Shopli earns commission on qualifying purchases' : t.disclosure}
          </h2>
          <p className="text-xs leading-relaxed mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>
            {DISCLOSURE[lang] || DISCLOSURE.en}
          </p>

          <nav aria-label={lang === 'en' ? 'Legal' : t.explore} className="mb-4">
            <ul className="flex flex-wrap gap-3 text-xs">
              {legalLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:underline" style={{ color: 'var(--shopli-warm-gray)' }}>
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href="https://oddities.app/" className="hover:underline" style={{ color: 'var(--shopli-warm-gray)' }}>
                  Oddities
                </a>
              </li>
              {BRAND_PROFILES.map((p) => (
                <li key={p.url}>
                  <a href={p.url} rel="noopener me" className="hover:underline" style={{ color: 'var(--shopli-warm-gray)' }}>
                    {p.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <p className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
            © {new Date().getFullYear()} Shopli · {t.tm}
          </p>
        </div>
      </div>
    </footer>
  );
}
