import type { MoodBoardLink } from '../lib/moodboards';
import { tileBg } from '../lib/tile';

/** Entry point to the mood boards, which nothing else on the site links to. */
const COPY: Record<string, [string, string]> = {
  en: ['Build a whole setup', 'Every piece that goes together, on one page'],
  he: ['בנו סט שלם', 'כל הפריטים שהולכים ביחד, בעמוד אחד'],
  fr: ['Composer un ensemble complet', 'Toutes les pièces qui vont ensemble, sur une seule page'],
  de: ['Ein komplettes Set zusammenstellen', 'Alles, was zusammengehört, auf einer Seite'],
  es: ['Arma un conjunto completo', 'Todas las piezas que van juntas, en una sola página'],
  it: ['Componi un set completo', 'Tutti i pezzi che vanno insieme, in una sola pagina'],
  ru: ['Соберите полный набор', 'Всё, что подходит друг к другу, на одной странице'],
};

export default function MoodBoardsRow({ links, region, rtl, lang }: { links: MoodBoardLink[]; region: string; rtl: boolean; lang?: string }) {
  const [title, sub] = COPY[lang || (rtl ? 'he' : 'en')] || COPY.en;
  if (!links?.length) return null;
  return (
    <section aria-labelledby="mood-boards" className="flex flex-col gap-3">
      <h2 id="mood-boards" className="text-xl sm:text-2xl font-bold m-0">
        {title}
      </h2>
      <p className="text-sm m-0" style={{ color: '#5C554C' }}>
        {sub}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {links.map((l) => (
          <a
            key={l.slug}
            href={`/${region}/mood/${l.slug}`}
            data-track="mood-board-row"
            className="px-5 py-4 rounded-2xl text-base font-semibold flex items-center justify-between gap-2 transition-transform hover:-translate-y-0.5"
            style={{ background: tileBg(l.slug), color: 'var(--shopli-ink)', textDecoration: 'none' }}
          >
            <span>{l.title}</span>
            <span aria-hidden="true">{rtl ? '←' : '→'}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
