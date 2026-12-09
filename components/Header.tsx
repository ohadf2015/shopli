import { useState, useRef, useEffect, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Icon from './icons';
import { ALL_REGIONS, getRegion, RegionCode } from '../lib/regions';
import { getThemeGroups } from '../lib/collection-themes';
import { getWishlistSnapshot } from '../lib/useWishlist';
import { isWeeklyRegion } from '../lib/weekly';
import { deckNavLabel, deckPath } from '../lib/deck-nav';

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
          aria-label={rtl ? 'shopli – דף הבית' : 'shopli home'}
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
              placeholder={rtl ? 'חפשו או הדביקו קישור מאליאקספרס' : 'Search or paste an AliExpress link'}
              className="w-full ps-9 pe-3 py-2 text-sm rounded-xl border border-[#CDBFA8] bg-white focus:outline-none focus:ring-2 focus:ring-orange-300 transition-colors"
              style={{ color: 'var(--shopli-navy)' }}
              aria-label={rtl ? 'חיפוש מוצרים' : 'Search products'}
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
            {rtl ? 'בית' : 'Home'}
          </Link>

          <Link
            href={`/${currentRegion}/trending`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {rtl ? 'טרנדים' : 'Trending'}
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
              {rtl ? 'קטגוריות' : 'Categories'}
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
                  {rtl ? 'כל הקטגוריות ←' : 'All categories →'}
                </Link>
              </div>
            )}
          </div>

          <Link
            href={`/${currentRegion}/alternative`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {rtl ? 'למצוא בזול' : 'Find it cheaper'}
          </Link>

          {isWeeklyRegion(currentRegion) && (
            <Link
              href={`/${currentRegion}/weekly`}
              className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
              style={{ color: 'var(--shopli-navy)' }}
            >
              {rtl ? 'השבועי' : 'Weekly'}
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
            {rtl ? 'משחק' : 'Game'}
          </Link>

          <Link
            href={`/${currentRegion}/compare`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors"
            style={{ color: 'var(--shopli-navy)' }}
          >
            {rtl ? 'השוואה' : 'Compare'}
          </Link>
          <Link
            href={`/${currentRegion}/wishlist`}
            className="px-2 xl:px-3 py-2 text-sm font-medium rounded-lg hover:bg-[#FFF4E4] transition-colors inline-flex items-center gap-1.5 relative"
            style={{ color: 'var(--shopli-navy)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
            </svg>
            {rtl ? 'מועדפים' : 'Wishlist'}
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
              {rtl ? 'טלגרם' : 'Telegram'}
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
            aria-label={rtl ? 'חיפוש' : 'Search'}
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
              aria-label={rtl ? 'בחירת אזור' : 'Select region'}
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
            aria-label={menuOpen ? (rtl ? 'סגור תפריט' : 'Close menu') : (rtl ? 'תפריט' : 'Menu')}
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
              placeholder={rtl ? 'חפשו או הדביקו קישור מאליאקספרס' : 'Search or paste an AliExpress link'}
              className="flex-1 min-w-0 px-3 py-2.5 text-sm rounded-xl border border-[#141414] focus:outline-none focus:ring-2 focus:ring-orange-200"
              style={{ color: 'var(--shopli-navy)' }}
              enterKeyHint="search"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold shrink-0 min-h-[44px]"
              style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
            >
              {rtl ? 'חפש' : 'Go'}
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
            {rtl ? 'בית' : 'Home'}
          </Link>
          <Link
            href={`/${currentRegion}/trending`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {rtl ? 'טרנדים' : 'Trending'}
          </Link>
          <Link
            href={`/${currentRegion}/alternative`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {rtl ? 'למצוא את זה בזול באליאקספרס' : 'Find it cheaper on AliExpress'}
          </Link>
          {isWeeklyRegion(currentRegion) && (
            <Link
              href={`/${currentRegion}/weekly`}
              className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
              onClick={() => setMenuOpen(false)}
            >
              {rtl ? 'שופלי השבועי' : 'The Weekly'}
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
            {rtl ? 'משחק' : 'Game'}
          </Link>
          <Link
            href={`/${currentRegion}/compare`}
            className="block px-3 py-3 rounded-lg font-medium text-sm hover:bg-[#FFF4E4] min-h-[44px]"
            onClick={() => setMenuOpen(false)}
          >
            {rtl ? 'השוואה' : 'Compare'}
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
            {rtl ? 'מועדפים' : 'Wishlist'}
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
              {rtl ? 'טלגרם' : 'Telegram'}
            </a>
          )}

          <div className="pt-2 mt-1 border-t border-[#141414]">
            <p
              className="px-3 py-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--shopli-warm-gray)' }}
            >
              {rtl ? 'קטגוריות' : 'Categories'}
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
              {rtl ? 'הצג הכל ←' : 'View all →'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
