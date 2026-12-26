import { promoCopy, trendTileCopy } from '../lib/game-copy';
import MallGlance from './MallGlance';
import { trackConversion } from '../lib/analytics';

/** Ways into the site that are not the feed: the 3D mall, the trend hub and the price game. Server-rendered links, no script until a tap. */
export default function HomeExploreTiles({ region, lang, rtl }: { region: string; lang: string; rtl: boolean }) {
  const trend = trendTileCopy(lang);
  const game = promoCopy(lang);
  const arrow = rtl ? '←' : '→';
  const tiles = [
    { key: 'trend', href: `/${region}/trend`, ...trend, track: 'home_trend_tile' },
    { key: 'game', href: `/${region}/game?ref=home_tile`, ...game, track: 'home_game_tile' },
  ];
  return (
    <section aria-label={`${trend.heading} · ${game.heading}`} className="grid gap-3 sm:grid-cols-2">
      <MallGlance region={region} placement="home" className="sm:col-span-2" />
      {tiles.map((t) => (
        <a
          key={t.key}
          href={t.href}
          className="explore-tile"
          data-track={t.track}
          onClick={() => trackConversion(t.key === 'game' ? 'game_promo_click' : 'trend_tile_click', { region, placement: 'home' })}
        >
          <span className="explore-tile-text">
            <span className="explore-tile-title">{t.heading}</span>
            <span className="explore-tile-body">{t.body}</span>
          </span>
          <span className="explore-tile-cta">
            {t.cta} <span aria-hidden="true">{arrow}</span>
          </span>
        </a>
      ))}
    </section>
  );
}
