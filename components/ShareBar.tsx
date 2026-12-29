import React, { useEffect, useState } from 'react';
import Icon from './icons';
import { trackShareClick, SharePageType, ShareNetwork } from '../lib/analytics';
import { chatFor, chatShareUrl, shareLink } from '../lib/share-link';

interface ShareBarProps {
  /** Page/product title used in the shared message */
  title: string;
  /** Absolute URL to share */
  url: string;
  /** Optional extra line in the shared message */
  description?: string;
  /** Which surface the bar sits on — reported as page_type in share_click */
  pageType: SharePageType;
  /** Region code, reported in share_click */
  region?: string;
  /** Button-label locale */
  locale?: string;
  /** RTL layout (labels only — flexbox handles direction) */
  rtl?: boolean;
  /** Also offer Google's "add to favorites" link for the site (articles only) */
  googleFavorites?: boolean;
  /** Size variant */
  size?: 'sm' | 'md';
  className?: string;
}

// Short labels — the full CTA ("שתפו בוואטסאפ") lives in the surrounding copy.
const LABELS: Record<string, { whatsapp: string; telegram: string; native: string; favorites: string }> = {
  he: { whatsapp: 'וואטסאפ', telegram: 'טלגרם', native: 'שיתוף', favorites: 'הוספה למועדפים בגוגל' },
  en: { whatsapp: 'WhatsApp', telegram: 'Telegram', native: 'Share', favorites: 'Add to Google favorites' },
  fr: { whatsapp: 'WhatsApp', telegram: 'Telegram', native: 'Partager', favorites: 'Ajouter aux favoris Google' },
  de: { whatsapp: 'WhatsApp', telegram: 'Telegram', native: 'Teilen', favorites: 'Zu Google-Favoriten hinzufügen' },
  es: { whatsapp: 'WhatsApp', telegram: 'Telegram', native: 'Compartir', favorites: 'Añadir a favoritos de Google' },
  it: { whatsapp: 'WhatsApp', telegram: 'Telegram', native: 'Condividi', favorites: 'Aggiungi ai preferiti di Google' },
  ru: { whatsapp: 'WhatsApp', telegram: 'Telegram', native: 'Поделиться', favorites: 'Добавить в избранное Google' },
};

/**
 * Google's documented deep link for adding a site to a reader's favorites,
 * so its articles rank higher for them in Top Stories. A plain link: no
 * Google script is loaded. The domain is fixed, not taken from SITE_URL,
 * because a preview deployment's host is not the publication.
 */
export const GOOGLE_FAVORITES_URL = 'https://www.google.com/preferences/favorites?q=tryshopli.com';

const GOOGLE_G_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const WA_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

/**
 * WhatsApp + Telegram + native-share bar. Icon-only on screens ≤480px.
 * Every tap fires the
 * PostHog `share_click { page_type, network, region }` event.
 */
export default function ShareBar({
  title,
  url,
  description,
  pageType,
  region,
  locale = 'en',
  googleFavorites = false,
  size = 'sm',
  className = '',
}: ShareBarProps) {
  const labels = LABELS[locale] || LABELS.en;
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    try {
      setCanNativeShare(typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function');
    } catch {
      /* never let feature detection break the bar */
    }
  }, []);

  const waUrl = chatShareUrl('whatsapp', title, url, description);
  const tgUrl = chatShareUrl('telegram', title, url);

  const sizeClasses = size === 'sm' ? 'text-xs px-3 py-1.5 gap-1.5' : 'text-sm px-4 py-2 gap-2';
  const base =
    'inline-flex items-center rounded-full font-medium transition-opacity duration-150 hover:opacity-90';

  const track = (network: ShareNetwork) => {
    trackShareClick({ page_type: pageType, network, region });
  };

  const onNativeShare = async () => {
    track('native');
    try {
      await (navigator as any).share({ title, text: description ? `${title} — ${description}` : title, url: shareLink(url, 'native') });
    } catch {
      /* user dismissed the sheet — not an error */
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} role="group" aria-label={labels.native}>
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={labels.whatsapp}
        className={`${base} ${sizeClasses}`}
        style={{ backgroundColor: '#25D366', color: '#fff' }}
        onClick={() => track('whatsapp')}
      >
        {WA_ICON}
        <span className="max-[480px]:hidden">{labels.whatsapp}</span>
      </a>
      <a
        href={tgUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={labels.telegram}
        className={`${base} ${sizeClasses}`}
        style={{ backgroundColor: '#229ED9', color: '#fff' }}
        onClick={() => track('telegram')}
      >
        <Icon name="telegram" size={16} />
        <span className="max-[480px]:hidden">{labels.telegram}</span>
      </a>
      {canNativeShare && (
        <button
          type="button"
          aria-label={labels.native}
          className={`${base} ${sizeClasses} border border-[#141414] bg-white`}
          style={{ color: 'var(--shopli-navy)' }}
          onClick={onNativeShare}
        >
          <Icon name="share" size={16} />
          <span className="max-[480px]:hidden">{labels.native}</span>
        </button>
      )}
      {googleFavorites && (
        <a
          href={GOOGLE_FAVORITES_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={labels.favorites}
          className={`${base} ${sizeClasses} border border-[#141414] bg-white`}
          style={{ color: 'var(--shopli-navy)' }}
          onClick={() => track('google_favorites')}
        >
          {GOOGLE_G_ICON}
          <span className="max-[480px]:hidden">{labels.favorites}</span>
        </a>
      )}
    </div>
  );
}

const COPIED: Record<string, string> = {
  he: 'הקישור הועתק',
  en: 'Link copied',
  fr: 'Lien copié',
  de: 'Link kopiert',
  es: 'Enlace copiado',
  it: 'Link copiato',
  ru: 'Ссылка скопирована',
};

/**
 * Two round buttons for the top of a page: the reader's chat app, and the phone's own share sheet.
 * A browser without a share sheet copies the link instead.
 */
export function ShareButtons({ title, url, pageType, region, locale = 'en', className = '' }: Pick<ShareBarProps, 'title' | 'url' | 'pageType' | 'region' | 'locale' | 'className'>) {
  const labels = LABELS[locale] || LABELS.en;
  const chat = chatFor(locale);
  const [copied, setCopied] = useState(false);
  const track = (network: ShareNetwork) => trackShareClick({ page_type: pageType, network, region });

  const share = async () => {
    if (typeof navigator.share === 'function') {
      track('native');
      await navigator.share({ title, text: title, url: shareLink(url, 'native') }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(shareLink(url, 'copy'));
      track('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard blocked: nothing was copied, so nothing is claimed */
    }
  };

  return (
    <div className={`share-buttons ${className}`} role="group" aria-label={labels.native}>
      <a
        href={chatShareUrl(chat, title, url)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={labels[chat]}
        title={labels[chat]}
        style={{ background: chat === 'telegram' ? '#229ED9' : '#25D366', color: '#fff' }}
        onClick={() => track(chat)}
      >
        {chat === 'telegram' ? <Icon name="telegram" size={20} /> : WA_ICON}
      </a>
      <button type="button" aria-label={labels.native} title={labels.native} onClick={share}>
        <Icon name={copied ? 'check' : 'share'} size={20} />
      </button>
      <span role="status" className={copied ? 'share-copied' : 'sr-only'}>{copied ? COPIED[locale] || COPIED.en : ''}</span>
    </div>
  );
}

/** Google's "add to favorites" link on its own, for pages whose share buttons sit at the top. */
export function GoogleFavoriteLink({ pageType, region, locale = 'en' }: Pick<ShareBarProps, 'pageType' | 'region' | 'locale'>) {
  return (
    <a
      href={GOOGLE_FAVORITES_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full border border-[#141414] bg-white px-4 py-2 text-sm font-medium"
      style={{ color: 'var(--shopli-navy)' }}
      onClick={() => trackShareClick({ page_type: pageType, network: 'google_favorites', region })}
    >
      {GOOGLE_G_ICON}
      {(LABELS[locale] || LABELS.en).favorites}
    </a>
  );
}
