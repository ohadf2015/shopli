import { useRef, useState, type ReactNode } from 'react';
import Icon from './icons';
import PhotoButton from './PhotoButton';
import { productImage } from '../lib/img';
import { photoCopy } from '../lib/photo-copy';
import { getRegion } from '../lib/regions';
import { tileBg } from '../lib/tile';
import { trackGallery } from '../lib/analytics';

interface Props {
  photos: string[];
  title: string;
  region: string;
  productId: string;
  rtl: boolean;
  labels: { all: string; one: (n: number, of: number) => string };
  /** Drawn over the photo, such as the price-drop stamp. */
  children?: ReactNode;
}

/** A product's photos: swipe the large one, or pick from the small ones under it. */
export default function ProductGallery({ photos, title, region, productId, rtl, labels, children }: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const counted = useRef(false);
  const [shown, setShown] = useState(0);
  const [touched, setTouched] = useState(false);
  const many = photos.length > 1;

  const onScroll = () => {
    const el = strip.current;
    if (!el) return;
    const i = Math.min(photos.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
    setShown(i);
    if (i > 0 && !counted.current) {
      counted.current = true;
      trackGallery({ product_id: productId, region, photos: photos.length });
    }
  };
  const show = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth * (rtl ? -1 : 1) });

  return (
    <div className="min-w-0 self-start md:sticky md:top-24" onPointerEnter={() => setTouched(true)} onTouchStart={() => setTouched(true)} onFocus={() => setTouched(true)}>
      <div className="relative overflow-hidden" style={{ borderRadius: 28, background: tileBg(productId) }}>
        {photos.length ? (
          <div
            ref={strip}
            onScroll={many ? onScroll : undefined}
            className={`flex ${many ? 'gallery-strip' : ''}`}
            {...(many ? { role: 'group', tabIndex: 0, 'aria-label': labels.all } : {})}
          >
            {photos.map((url, i) => (
              <div key={url} className={`relative w-full flex-none flex items-center justify-center md:aspect-square ${many ? 'aspect-[8/7] snap-center snap-always' : 'aspect-square'}`}>
                <img
                  {...productImage(url, 800, '(max-width: 768px) 100vw, 640px')}
                  alt={i ? labels.one(i + 1, photos.length) : title}
                  className="object-contain bg-white"
                  style={{ width: '80%', height: '80%', borderRadius: 18, transform: `rotate(${rtl ? 2 : -2}deg)`, boxShadow: '0 18px 40px rgba(80, 50, 0, 0.2)' }}
                  loading={i === 0 || touched ? 'eager' : 'lazy'}
                  // lowercase: React 18 drops the camelCase prop, see TrendingRail.
                  fetchpriority={i ? 'low' : 'high'}
                />
                <PhotoButton
                  photos={photos}
                  at={i}
                  region={region}
                  place="product"
                  label={photoCopy(getRegion(region).lang).open}
                  tabIndex={i === shown ? 0 : -1}
                  className="absolute inset-0"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="aspect-square flex items-center justify-center" style={{ color: 'var(--shopli-warm-gray)' }}>
            <Icon name="package" size={64} />
          </div>
        )}
        {children}
      </div>
      {many && (
        <div className="gallery-thumbs flex gap-2 mt-2 p-1">
          {photos.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => show(i)}
              aria-label={labels.one(i + 1, photos.length)}
              aria-current={i === shown}
              className="gallery-thumb"
            >
              <img {...productImage(url, 100)} alt="" className="w-full h-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
