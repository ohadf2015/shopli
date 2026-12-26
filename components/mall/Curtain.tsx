import { useEffect, useState } from 'react';
import { ICONS, type IconName } from './icons';
import css from './curtain.module.css';
import { useMall } from './store';

const SORRY = {
  webgl: 'This browser could not start 3D. Try opening the page in Chrome.',
  empty: 'Shopli has no fresh products for your region right now. Try again in a few minutes.',
  load: 'The mall did not load. Check your connection and try again.',
};
export type Sorry = keyof typeof SORRY;

const DOORS = 6;

const Still = ({ when, light }: { when: 'day' | 'night'; light?: number }) => (
  <picture style={light === undefined ? undefined : { opacity: light }}>
    <source media="(orientation: portrait)" srcSet={`/mall/door-${when}-tall.webp`} />
    <img src={`/mall/door-${when}.webp`} alt="" />
  </picture>
);

/**
 * What you see while the mall loads: its own first view in the dark. The lights come on as the
 * parts arrive, shop by shop, and the picture gives way to the real place at the same spot.
 */
export default function Curtain({ font }: { font: string }) {
  const { progress, doors, sorry } = useMall();
  const open = useMall((s) => s.mode !== 'load');
  const [day, setDay] = useState(false);
  useEffect(() => {
    const hour = new Date().getHours();
    setDay(hour >= 7 && hour < 17);
  }, []);
  const lit = open ? DOORS : Math.min(DOORS, Math.floor(progress * (DOORS + 1)));
  const latest = doors[Math.min(lit, doors.length) - 1];

  return (
    <div className={open ? `${css.curtain} ${css.open}` : css.curtain} style={{ fontFamily: font }} aria-hidden={open}>
      <Still when="night" />
      {day && <Still when="day" light={open ? 1 : Math.max(0, progress - 0.25) * 1.33} />}
      <div className={css.dim} style={{ opacity: open ? 0 : 0.5 * (1 - progress) }} />
      <div className={css.words}>
        <h1>The hanging jungle</h1>
        {sorry ? (
          <>
            <p role="alert">{SORRY[sorry]}</p>
            <p className={css.ways}>
              {sorry !== 'webgl' && (
                <button type="button" onClick={() => window.location.reload()}>
                  Try again
                </button>
              )}
              <a href="/">Go to Shopli</a>
            </p>
          </>
        ) : (
          <>
            <ul className={css.lamps} aria-hidden="true">
              {Array.from({ length: DOORS }, (_, i) => (
                <li key={i} className={i < lit && doors.length ? css.lit : undefined}>
                  {doors[i] && (
                    <svg viewBox="0 0 24 24" width="24" height="24">
                      <path d={ICONS[doors[i].id as IconName] ?? ICONS.store} />
                    </svg>
                  )}
                </li>
              ))}
            </ul>
            <p
              role="progressbar"
              aria-label="Loading the mall"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              {latest && lit > 0 ? `The lights are on in ${latest.name}` : 'Unlocking the doors'}
            </p>
          </>
        )}
        <small>
          The products are sold on AliExpress. Shopli earns a commission when you buy, at no extra cost to you.
        </small>
      </div>
    </div>
  );
}
