import { promoCopy } from '../lib/game-copy';
import { trackConversion } from '../lib/analytics';

/** A small invitation to Guess the Price, for pages where the shopper has hit a dead end (an ended deal). */
export default function GamePromo({ region, lang, rtl, placement }: { region: string; lang: string; rtl: boolean; placement: string }) {
  const t = promoCopy(lang);
  return (
    <a
      href={`/${region}/game?ref=${placement}`}
      className="explore-tile mx-auto mt-6 max-w-xl text-start"
      data-track={`game_promo_${placement}`}
      onClick={() => trackConversion('game_promo_click', { region, placement })}
    >
      <span aria-hidden="true" className="explore-tile-glyph">🎯</span>
      <span className="explore-tile-text">
        <span className="explore-tile-title">{t.heading}</span>
        <span className="explore-tile-body">{t.body}</span>
      </span>
      <span className="explore-tile-cta">
        {t.cta} <span aria-hidden="true">{rtl ? '←' : '→'}</span>
      </span>
    </a>
  );
}
