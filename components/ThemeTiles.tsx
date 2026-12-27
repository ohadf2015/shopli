import type { ThemeTile } from '../lib/trend-themes';

/** Tiles to trend theme pages, for the trend hub, the trending page and under a theme. */
export default function ThemeTiles({ region, tiles, heading, className = '' }: { region: string; tiles: ThemeTile[]; heading: string; className?: string }) {
  if (!tiles.length) return null;
  return (
    <section className={className} aria-labelledby="themes-h">
      <h2 id="themes-h" className="text-xl font-extrabold">{heading}</h2>
      <div className="theme-tiles">
        {tiles.map((t) => (
          <a key={t.slug} href={`/${region}/trend/${t.slug}`} className="theme-tile" style={{ '--gift-a': t.tones[0], '--gift-b': t.tones[1] } as React.CSSProperties}>
            <span className="theme-tile-title">{t.title}</span>
            <span className="theme-tile-line">{t.line}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
