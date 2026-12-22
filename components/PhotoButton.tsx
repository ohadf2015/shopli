import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { trackPhotoOpened, type PhotoPlace } from '../lib/analytics';
import { backCloses, type BackHold } from '../lib/back-closes';
import { cdnImage, fullImage } from '../lib/img';
import { photoCopy } from '../lib/photo-copy';
import { getRegion } from '../lib/regions';
import Icon from './icons';

interface ViewerProps {
  photos: string[];
  start: number;
  region: string;
  dialog: RefObject<HTMLDialogElement>;
  onClose: () => void;
}

const SWIPE_PX = 50;
const ARROWS: Record<string, [x: number, y: number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const pinchedIn = () => (window.visualViewport?.scale ?? 1) > 1.01;

/** The photos at full screen: one at a time, and a tap makes it large enough to read a size chart on a phone. */
export function PhotoViewer({ photos, start, region, dialog, onClose }: ViewerProps) {
  const { lang, direction } = getRegion(region);
  const t = photoCopy(lang);
  const rtl = direction === 'rtl';
  const stage = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [at, setAt] = useState(start);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const many = photos.length > 1;

  useEffect(() => {
    dialog.current?.showModal();
  }, [dialog]);
  useEffect(() => {
    const el = stage.current;
    if (el && zoom) el.scrollTo(zoom.x * el.scrollWidth - el.clientWidth / 2, zoom.y * el.scrollHeight - el.clientHeight / 2);
  }, [zoom]);

  const move = (by: number) => {
    setZoom(null);
    setAt((i) => (i + by + photos.length) % photos.length);
  };
  const round = 'grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-[#141414] bg-white text-[#141414]';

  return (
    <dialog
      ref={dialog}
      className="photo-viewer"
      aria-label={t.title}
      onClose={onClose}
      onKeyDown={(e) => {
        const to = ARROWS[e.key];
        if (!to) return;
        const el = stage.current;
        if (zoom && el) el.scrollBy((to[0] * el.clientWidth) / 4, (to[1] * el.clientHeight) / 4);
        else if (many && to[0]) move(to[0] > 0 === rtl ? -1 : 1);
        else return;
        e.preventDefault();
      }}
    >
      <div className="flex items-center justify-between gap-3 p-3">
        <span className="price-mono px-2 text-sm font-bold" dir="ltr" aria-live="polite">{many ? `${at + 1} / ${photos.length}` : ''}</span>
        <button type="button" autoFocus aria-label={t.close} className={round} onClick={() => dialog.current?.close()}>
          <Icon name="close" size={22} />
        </button>
      </div>
      <div
        ref={stage}
        dir="ltr"
        className={`min-h-0 flex-1 overscroll-contain ${zoom ? 'overflow-auto' : 'overflow-hidden'}`}
        onTouchStart={(e) => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
        onTouchEnd={(e) => {
          const from = touch.current;
          touch.current = null;
          if (!from || !many || zoom || pinchedIn()) return;
          const dx = e.changedTouches[0].clientX - from.x;
          if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(e.changedTouches[0].clientY - from.y)) return;
          move(dx < 0 === rtl ? -1 : 1);
        }}
      >
        <button
          type="button"
          aria-label={zoom ? t.smaller : t.larger}
          className={`block ${zoom ? 'h-[250%] w-[250%] cursor-zoom-out' : 'h-full w-full cursor-zoom-in'}`}
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const byKey = e.detail === 0;
            setZoom(zoom ? null : { x: byKey ? 0.5 : (e.clientX - box.left) / box.width, y: byKey ? 0.5 : (e.clientY - box.top) / box.height });
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={photos[at]} src={zoom ? fullImage(photos[at]) : cdnImage(photos[at], 960)} alt={t.photo(at + 1, photos.length)} className="h-full w-full object-contain" />
        </button>
      </div>
      <div className="flex min-h-[72px] items-center justify-center gap-4 p-3">
        {many && (
          <>
            <button type="button" aria-label={t.previous} className={round} onClick={() => move(-1)}>
              <Icon name={rtl ? 'chevron-right' : 'chevron-left'} size={22} />
            </button>
            <button type="button" aria-label={t.next} className={round} onClick={() => move(1)}>
              <Icon name={rtl ? 'chevron-left' : 'chevron-right'} size={22} />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}

interface Props {
  photos: string[];
  /** The photo this button opens first. */
  at?: number;
  region: string;
  place: PhotoPlace;
  className?: string;
  /** Needed when the button holds no picture with an alt text of its own. */
  label?: string;
  tabIndex?: number;
  children?: ReactNode;
}

/** Makes a photo open large when it is tapped. */
export default function PhotoButton({ photos, at = 0, region, place, className = 'block w-full', label, tabIndex, children }: Props) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const hold = useRef<BackHold | null>(null);
  useEffect(() => () => hold.current?.drop(), []);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        tabIndex={tabIndex}
        className={`cursor-zoom-in ${className}`}
        onClick={() => {
          setOpen(true);
          hold.current = backCloses(() => dialog.current?.close());
          trackPhotoOpened({ place, region, photo: at + 1, photos: photos.length });
        }}
      >
        {children}
      </button>
      {open && (
        <PhotoViewer
          photos={photos}
          start={at}
          region={region}
          dialog={dialog}
          onClose={() => {
            hold.current?.release();
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
