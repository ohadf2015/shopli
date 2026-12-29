import type { ReactNode } from 'react';
import { productImage } from '../lib/img';
import { dutyFreeLine } from '../lib/landing-copy';
import { tileBg } from '../lib/tile';

export interface HeroPhoto { id: string; title: string; imageUrl?: string | null; price: number }

interface PageHeroProps {
  region: string;
  /** Picks the colour, so a page keeps its own. */
  tone: string;
  crumbs?: ReactNode;
  /** Drawn in the top corner. */
  share?: ReactNode;
  title: string;
  line?: string;
  chips: (string | null | undefined | false)[];
  note: string;
  photos: HeroPhoto[];
  money: (n: number) => string;
  children?: ReactNode;
}

/** The coloured top of a shopping page: its name, one line, the facts as chips, and three of its products as tilted photos. */
export default function PageHero({ region, tone, crumbs, share, title, line, chips, note, photos, money, children }: PageHeroProps) {
  const shown = photos.filter((p) => p?.id && p.imageUrl).slice(0, 3);
  const all = [...chips, dutyFreeLine(region)].filter((c): c is string => !!c);
  return (
    <section className="page-hero" style={{ background: tileBg(tone) }}>
      <div className="page-hero-copy">
        {share ? <div className="hero-top">{crumbs}{share}</div> : crumbs}
        <h1>{title}</h1>
        {line && <p className="page-hero-line">{line}</p>}
        {all.length > 0 && (
          <ul className="page-hero-chips">
            {all.map((c) => <li key={c}>{c}</li>)}
          </ul>
        )}
        {children}
        <p className="page-hero-note">{note}</p>
      </div>
      {shown.length === 3 && (
        <div className="page-hero-photos">
          {shown.map((p) => (
            <a key={p.id} href={`/${region}/product/${encodeURIComponent(p.id)}`} aria-label={p.title}>
              <img {...productImage(p.imageUrl!, 300, '(max-width: 767px) 32vw, 220px')} loading="eager" alt="" />
              <span dir="ltr">{money(p.price)}</span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
