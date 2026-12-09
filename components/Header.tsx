import { useState, useRef, useEffect, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Icon from './icons';
import { ALL_REGIONS, getRegion, RegionCode } from '../lib/regions';
import { getThemeGroups } from '../lib/collection-themes';
import { getWishlistSnapshot } from '../lib/useWishlist';
import { isWeeklyRegion } from '../lib/weekly';
import { deckNavLabel, deckPath } from '../lib/deck-nav';

const HEADER_COPY: Record<string, Record<string, string>> = {
  en: {
    homeAria: 'shopli home',
    placeholder: 'Search or paste an AliExpress link',
    searchProducts: 'Search products',
    home: 'Home',
    trending: 'Trending',
    categories: 'Categories',
    allCategories: 'All categories →',
    cheaper: 'Find it cheaper',
    weekly: 'Weekly',
    game: 'Game',
    compare: 'Compare',
    wishlist: 'Wishlist',
    telegram: 'Telegram',
    search: 'Search',
    selectRegion: 'Select region',
    closeMenu: 'Close menu',
    menu: 'Menu',
    go: 'Go',
    cheaperLong: 'Find it cheaper on AliExpress',
    weeklyLong: 'The Weekly',
    viewAll: 'View all →',
  },
  he: {
    homeAria: 'shopli – דף הבית',
    placeholder: 'חפשו או הדביקו קישור מאליאקספרס',
    searchProducts: 'חיפוש מוצרים',
    home: 'בית',
    trending: 'טרנדים',
    categories: 'קטגוריות',
    allCategories: 'כל הקטגוריות ←',
    cheaper: 'למצוא בזול',
    weekly: 'השבועי',
    game: 'משחק',
    compare: 'השוואה',
    wishlist: 'מועדפים',
    telegram: 'טלגרם',
    search: 'חיפוש',
    selectRegion: 'בחירת אזור',
    closeMenu: 'סגור תפריט',
    menu: 'תפריט',
    go: 'חפש',
    cheaperLong: 'למצוא את זה בזול באליאקספרס',
    weeklyLong: 'שופלי השבועי',
    viewAll: 'הצג הכל ←',
  },
  fr: {
    homeAria: 'shopli – accueil',
    placeholder: 'Rechercher ou coller un lien AliExpress',
    searchProducts: 'Rechercher des produits',
    home: 'Accueil',
    trending: 'Tendances',
    categories: 'Catégories',
    allCategories: 'Toutes les catégories →',
    cheaper: 'Trouver moins cher',
    weekly: 'L’hebdo',
    game: 'Jeu',
    compare: 'Comparer',
    wishlist: 'Favoris',
    telegram: 'Telegram',
    search: 'Rechercher',
    selectRegion: 'Choisir la région',
    closeMenu: 'Fermer le menu',
    menu: 'Menu',
    go: 'OK',
    cheaperLong: 'Trouver moins cher sur AliExpress',
    weeklyLong: 'L’hebdo Shopli',
    viewAll: 'Tout voir →',
  },
  de: {
    homeAria: 'shopli – Startseite',
    placeholder: 'Suchen oder AliExpress-Link einfügen',
    searchProducts: 'Produkte suchen',
    home: 'Start',
    trending: 'Trends',
    categories: 'Kategorien',
    allCategories: 'Alle Kategorien →',
    cheaper: 'Günstiger finden',
    weekly: 'Wochenausgabe',
    game: 'Spiel',
    compare: 'Vergleichen',
    wishlist: 'Merkliste',
    telegram: 'Telegram',
    search: 'Suchen',
    selectRegion: 'Region wählen',
    closeMenu: 'Menü schließen',
    menu: 'Menü',
    go: 'Los',
    cheaperLong: 'Günstiger auf AliExpress finden',
    weeklyLong: 'Shopli Wochenausgabe',
    viewAll: 'Alle ansehen →',
  },
  es: {
    homeAria: 'shopli – inicio',
    placeholder: 'Busca o pega un enlace de AliExpress',
    searchProducts: 'Buscar productos',
    home: 'Inicio',
    trending: 'Tendencias',
    categories: 'Categorías',
    allCategories: 'Todas las categorías →',
    cheaper: 'Encontrar más barato',
    weekly: 'Semanal',
    game: 'Juego',
    compare: 'Comparar',
    wishlist: 'Favoritos',
    telegram: 'Telegram',
    search: 'Buscar',
    selectRegion: 'Elegir región',
    closeMenu: 'Cerrar menú',
    menu: 'Menú',
    go: 'Ir',
    cheaperLong: 'Encontrar más barato en AliExpress',
    weeklyLong: 'El semanal de Shopli',
    viewAll: 'Ver todo →',
  },
  it: {
    homeAria: 'shopli – home',
    placeholder: 'Cerca o incolla un link AliExpress',
    searchProducts: 'Cerca prodotti',
    home: 'Home',
    trending: 'Tendenze',
    categories: 'Categorie',
    allCategories: 'Tutte le categorie →',
    cheaper: 'Trova a meno',
    weekly: 'Settimanale',
    game: 'Gioco',
    compare: 'Confronta',
    wishlist: 'Preferiti',
    telegram: 'Telegram',
    search: 'Cerca',
    selectRegion: 'Scegli la regione',
    closeMenu: 'Chiudi menu',
    menu: 'Menu',
    go: 'Vai',
    cheaperLong: 'Trova a meno su AliExpress',
    weeklyLong: 'Il settimanale di Shopli',
    viewAll: 'Vedi tutto →',
  },
  ru: {
    homeAria: 'shopli – главная',
    placeholder: 'Найдите товар или вставьте ссылку AliExpress',
    searchProducts: 'Поиск товаров',
    home: 'Главная',
    trending: 'В тренде',
    categories: 'Категории',
    allCategories: 'Все категории →',
    cheaper: 'Найти дешевле',
    weekly: 'Выпуск недели',
    game: 'Игра',
    compare: 'Сравнить',
    wishlist: 'Избранное',
    telegram: 'Telegram',
    search: 'Поиск',
    selectRegion: 'Выбрать регион',
    closeMenu: 'Закрыть меню',
    menu: 'Меню',
    go: 'Найти',
    cheaperLong: 'Найти дешевле на AliExpress',
    weeklyLong: 'Shopli: выпуск недели',
    viewAll: 'Смотреть все →',
  },
};

export default function Header({ currentRegion, dir, hideSearch = false }: { currentRegion: RegionCode; dir?: string; hideSearch?: boolean }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [wishlistCount, setWishlistCount] = useState(0);
  const regionRef = useRef<HTMLDivElement>(null);
  const catRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const region = getRegion(currentRegion);
  const rtl = region.direction === 'rtl';
  const lang = region.lang || 'en';
  const c = HEADER_COPY[lang] || HEADER_COPY.en;

  // Seven themes, not 78 collections. The flat list put 50 beauty niches in
  // front of anyone looking for a lamp; every collection is still one click
  // away on /collections. See lib/collection-themes.ts.
  const themes = getThemeGroups(lang);

  useEffect(() => {
    // Read initial + listen for changes
    const update = () => setWishlistCount(getWishlistSnapshot().length);
    update();
    window.addEventListener('shopli-wishlist-changed', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('shopli-wishlist-changed', update);
      window.removeEventListener('storage', update);
    };
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (regionRef.current && !regionRef.current.contains(e.target as Node)) {
        setRegionOpen(false);
      }
      if (catRef.current && !catRef.current.contains(e.target as Node)) {
        setCatOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  // Close menus on route change
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setCatOpen(false);
  }, [router.asPath]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/${currentRegion}/search?q=${encodeURIComponent(q)}`);
    setSearchOpen(false);
    setMenuOpen(false);
  };

  return (
    <header className="site-header sticky top-0 z-50" style={{ background: 'color-mix(in srgb, var(--shopli-cream) 92%, transparent)', borderBottom: '1px solid var(--shopli-line)' }}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Logo */}
        <Link
          href={`/${currentRegion}`}
          aria-label={c.homeAria}
          className="flex items-center gap-2 text-lg sm:text-xl font-extrabold tracking-tight shrink-0"
          style={{ color: 'var(--shopli-navy)' }}
        >
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden>
            <rect width="32" height="32" rx="8" fill="var(--shopli-orange)" />
            <path d="M9 12h14l-2 12H11L9 12z" fill="white" opacity="0.9" />
            <path d="M12 12c0-3 1-5 4-5s4 2 4 5" stroke="white" strokeWidth="2" fill="none" />
            <circle cx="16" cy="17" r="3" fill="var(--shopli-orange)" />
          </svg>
          <span>shopli</span>
        </Link>

        {/* Desktop search */}
        <form
          onSubmit={onSearch}
          className={hideSearch ? 'hidden' : 'hidden xl:flex flex-1 max-w-md mx-4'}
          role="search"
          toolname="search_site"
          tooldescription="Search shopli for AliExpress products by keyword or by pasting an AliExpress link."
        >
          <div className="relative w-full">
            <span
              className="absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              style={{ color: 'var(--shopli-warm-gray)' }}
              aria-hidden
            >
              <Icon name="search" size={16} />
            </span>
            <input
              type="search"
              toolparamdescription="Product keywords, or a full AliExpress product link."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={c.placeholder}
              className="w-full ps-9 pe-3 py-2 text-sm rounded-xl border border-[#CDBFA8] bg-white focus:outline-none focus:ring-2 focus:ring-orange-300 transition-colors"
              style={{ color: 'var(--shopli-navy)' }}
              aria-label={c.searchProducts}
            />
          </div>
        </form>

        {/* Nav links — desktop */}
        <nav className="hidden lg:flex items-center gap-0.5 shrink-0">
          <Link
            href={`/${currentRegion}`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {c.home}
          </Link>

          <Link
            href={`/${currentRegion}/trending`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {c.trending}
          </Link>

          {/* Categories dropdown */}
          <div className="relative" ref={catRef}>
            <button
              type="button"
              onClick={() => setCatOpen(!catOpen)}
              className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors inline-flex items-center gap-1"
              style={{ color: 'var(--shopli-navy)' }}
              aria-expanded={catOpen}
              aria-haspopup="true"
            >
              {c.categories}
              <Icon name="chevron-down" size={14} />
            </button>
            {catOpen && (
              <div className="absolute top-full mt-1 start-0 bg-white border border-[#141414] rounded-xl shadow-lg overflow-hidden min-w-[260px] max-h-[70vh] overflow-y-auto z-50">
                {themes.map((th) => (
                  <Link
                    key={th.key}
                    href={`/${currentRegion}/collections#${th.key}`}
                    onClick={() => setCatOpen(false)}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-[#FFF4E4] transition-colors"
                    style={{ color: 'var(--shopli-navy)' }}
                  >
                    <span className="font-medium">{th.name[lang] || th.name.en}</span>
                    <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {th.collections.length}
                    </span>
                  </Link>
                ))}
                <Link
                  href={`/${currentRegion}/collections`}
                  onClick={() => setCatOpen(false)}
                  className="block px-4 py-2.5 text-sm font-semibold border-t border-gray-50 hover:bg-orange-50/50"
                  style={{ color: 'var(--shopli-orange-text)' }}
                >
                  {c.allCategories}
                </Link>
              </div>
            )}
          </div>

          <Link
            href={`/${currentRegion}/alternative`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {c.cheaper}
          </Link>

          {isWeeklyRegion(currentRegion) && (
            <Link
              href={`/${currentRegion}/weekly`}
              className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
              style={{ color: 'var(--shopli-navy)' }}
            >
              {c.weekly}
            </Link>
          )}

          {currentRegion === 'il' && (
            <Link
              href="/il/aliexpress-deals"
              className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
              style={{ color: 'var(--shopli-navy)' }}
            >
              מבצעים השבוע
            </Link>
          )}

          {/* Icon only until xl: the Hebrew row with the weekly deals link has no room for one more label. */}
          <Link
            href={deckPath(currentRegion)}
            aria-label={deckNavLabel(lang)}
            title={deckNavLabel(lang)}
            className="px-2.5 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            style={{ color: 'var(--shopli-navy)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
              <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
              <circle cx="12" cy="12" r="1.2" fill="currentColor" />
            </svg>
            <span className="hidden xl:inline">{deckNavLabel(lang)}</span>
          </Link>

          <Link
            href={`/${currentRegion}/game`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {c.game}
          </Link>

          <Link
            href={`/${currentRegion}/compare`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {c.compare}
          </Link>
          <Link
            href={`/${currentRegion}/wishlist`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors inline-flex items-center gap-1.5 relative"
            style={{ color: 'var(--shopli-navy)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
            </svg>
            {c.wishlist}
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold flex items-center justify-center px-1"
                style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
              >
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}
          </Link>
          {region.tgChannel && (
            <a
              href={`https://t.me/${region.tgChannel}`}
              target="_blank"
              rel="noopener"
              className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors flex items-center gap-1.5"
              style={{ color: 'var(--shopli-navy)' }}
            >
              <Icon name="telegram" size={14} />
              {c.telegram}
            </a>
          )}
        </nav>

        {/* Right side — search (mobile) + region + menu */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            className="xl:hidden p-2.5 rounded-lg hover:bg-[#FFF4E4] min-w-[44px] min-h-[44px] flex items-center justify-center"
            onClick={() => setSearchOpen(!searchOpen)}
            style={{ color: 'var(--shopli-navy)' }}
            aria-label={c.search}
            aria-expanded={searchOpen}
          >
            <Icon name={searchOpen ? 'close' : 'search'} size={20} />
          </button>

          <div className="relative" ref={regionRef}>
            <button
              type="button"
              onClick={() => setRegionOpen(!regionOpen)}
              className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors min-h-[44px]"
              style={{ color: 'var(--shopli-navy)' }}
              aria-label={c.selectRegion}
            >
              <Icon name={region.flag as any} size={18} />
              <span className="hidden sm:inline">{region.label}</span>
              <Icon name="chevron-down" size={14} />
            </button>

            {regionOpen && (
              /* `end-0` is inset-inline-end, resolved against this element's OWN
                 direction — so the `direction: ltr` that keeps the locale names
                 readable was also flipping the anchor to the right edge. On the
                 Hebrew site the button sits at the far left, and the 200px menu
                 hung 52px off the viewport, clipping the flags. Direction now
                 applies to the contents; the anchoring stays with the page. */
              <div
                className="absolute top-full mt-1 end-0 bg-white border border-[#141414] rounded-xl shadow-lg overflow-hidden min-w-[200px] z-50"
              >
                <div style={{ direction: 'ltr' }}>
                {ALL_REGIONS.map((r) => (
                  <Link
                    key={r.code}
                    href={`/${r.code}`}
                    onClick={() => setRegionOpen(false)}
                    className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      r.code === currentRegion
                        ? 'bg-orange-50 font-semibold'
                        : 'hover:bg-[#FFF4E4]'
                    }`}
                  >
                    <Icon name={`${r.code}-flag` as any} size={18} />
                    <div className="flex-1">
                      <div className="font-medium" style={{ color: 'var(--shopli-navy)' }}>
                        {r.label}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                        {r.localeLabel}
                      </div>
                    </div>
                    {r.code === currentRegion && (
                      <Icon name="check" size={14} className="text-shopli-orange-text" />
                    )}
                  </Link>
                ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="lg:hidden p-2.5 rounded-lg hover:bg-[#FFF4E4] min-w-[44px] min-h-[44px] flex items-center justify-center"
            onClick={() => setMenuOpen(!menuOpen)}
            style={{ color: 'var(--shopli-navy)' }}
            aria-label={menuOpen ? (c.closeMenu) : (c.menu)}
            aria-expanded={menuOpen}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </div>

      {/* Mobile search bar */}
      {searchOpen && (
        <div className="xl:hidden border-t border-[#141414] bg-white px-3 py-3">
          <form onSubmit={onSearch} className="flex gap-2" role="search">
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={c.placeholder}
              className="flex-1 min-w-0 px-3 py-2.5 text-sm rounded-xl border border-[#141414] focus:outline-none focus:ring-2 focus:ring-orange-200"
              style={{ color: 'var(--shopli-navy)' }}
              enterKeyHint="search"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold shrink-0 min-h-[44px]"
              style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
            >
              {c.go}
            </button>
          </form>
        </div>
      )}

      {/* Mobile nav */}
      {menuOpen && (
        <div className="lg:hidden border-t border-[#141414] bg-white px-3 pb-4 pt-2 space-y-0.5 max-h-[80vh] overflow-y-auto">
          <Link
            href={`/${currentRegion}`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {c.home}
          </Link>
          <Link
            href={`/${currentRegion}/trending`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {c.trending}
          </Link>
          <Link
            href={`/${currentRegion}/alternative`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {c.cheaperLong}
          </Link>
          {isWeeklyRegion(currentRegion) && (
            <Link
              href={`/${currentRegion}/weekly`}
              className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
              onClick={() => setMenuOpen(false)}
            >
              {c.weeklyLong}
            </Link>
          )}

          {currentRegion === 'il' && (
            <Link
              href="/il/aliexpress-deals"
              className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
              onClick={() => setMenuOpen(false)}
            >
              מבצעים עלי אקספרס השבוע
            </Link>
          )}
          <Link
            href={deckPath(currentRegion)}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {deckNavLabel(lang)}
          </Link>
          <Link
            href={`/${currentRegion}/game`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {c.game}
          </Link>
          <Link
            href={`/${currentRegion}/compare`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {c.compare}
          </Link>
          <Link
            href={`/${currentRegion}/wishlist`}
            className="flex items-center gap-2 px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            style={{ color: 'var(--shopli-navy)' }}
            onClick={() => setMenuOpen(false)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
            </svg>
            {c.wishlist}
            {wishlistCount > 0 && (
              <span className="text-[10px] font-bold ml-auto rounded-full px-1.5 py-0.5"
                style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
              >
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}
          </Link>
          {region.tgChannel && (
            <a
              href={`https://t.me/${region.tgChannel}`}
              target="_blank"
              rel="noopener"
              className="flex items-center gap-2 px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
              onClick={() => setMenuOpen(false)}
            >
              <Icon name="telegram" size={16} />
              {c.telegram}
            </a>
          )}

          <div className="pt-2 mt-1 border-t border-[#141414]">
            <p
              className="px-3 py-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--shopli-warm-gray)' }}
            >
              {c.categories}
            </p>
            {themes.map((th) => (
              <Link
                key={th.key}
                href={`/${currentRegion}/collections#${th.key}`}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm hover:bg-[#FFF4E4] min-h-[44px]"
                style={{ color: 'var(--shopli-navy)' }}
                onClick={() => setMenuOpen(false)}
              >
                <span>{th.name[lang] || th.name.en}</span>
                <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {th.collections.length}
                </span>
              </Link>
            ))}
            <Link
              href={`/${currentRegion}/collections`}
              className="block px-3 py-2.5 rounded-lg text-sm font-semibold"
              style={{ color: 'var(--shopli-orange-text)' }}
              onClick={() => setMenuOpen(false)}
            >
              {c.viewAll}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
