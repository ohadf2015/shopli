import type { PricePoint } from './verdict';

export interface ChartPoint {
  day: string;
  price: number;
  /** Percent of the plot, from its start edge and from the top. */
  x: number;
  y: number;
}

export interface PriceChartShape {
  points: ChartPoint[];
  /** Runs of readings close enough together to join with a line. */
  runs: ChartPoint[][];
  /** Jumps over days without a reading. */
  gaps: Array<[ChartPoint, ChartPoint]>;
  low: ChartPoint;
  high: ChartPoint;
  usualY: number | null;
}

export type ChartReading = Pick<PricePoint, 'day' | 'price'>;

/** Two dots are not a history. */
export const MIN_CHART_POINTS = 3;
const MAX_GAP_DAYS = 3;
/** The plot covers at least this share of the price, so a 1% wobble does not draw as a cliff. */
const MIN_RANGE = 0.2;
const PAD = 10;

/** What we recorded, ending at the price on the page on the day it was read, unless that is too long ago. */
export function chartReadings(history: PricePoint[], priceNow: number, readOn: string | null): ChartReading[] {
  const seen = history.filter((p) => p.price > 0 && p.day !== readOn).map(({ day, price }) => ({ day, price }));
  return [...seen, ...(readOn ? [{ day: readOn, price: priceNow }] : [])].sort((a, b) => a.day.localeCompare(b.day));
}

export function priceChart(readings: ChartReading[], usual: number | null, rtl = false): PriceChartShape | null {
  if (readings.length < MIN_CHART_POINTS) return null;
  const at = (d: string) => Date.parse(d) / 86400000;
  const first = at(readings[0].day);
  const span = Math.max(1, at(readings[readings.length - 1].day) - first);
  const values = [...readings.map((p) => p.price), ...(usual ? [usual] : [])];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const mid = (min + max) / 2;
  const range = Math.max(max - min, mid * MIN_RANGE);
  const yOf = (price: number) => PAD + (0.5 - (price - mid) / range) * (100 - PAD * 2);
  const points = readings.map((p) => {
    const along = ((at(p.day) - first) / span) * 100;
    return { ...p, x: rtl ? 100 - along : along, y: yOf(p.price) };
  });
  const runs: ChartPoint[][] = [[points[0]]];
  const gaps: PriceChartShape['gaps'] = [];
  for (let i = 1; i < points.length; i++) {
    if (at(points[i].day) - at(points[i - 1].day) > MAX_GAP_DAYS) {
      gaps.push([points[i - 1], points[i]]);
      runs.push([points[i]]);
    } else runs[runs.length - 1].push(points[i]);
  }
  return {
    points,
    runs,
    gaps,
    low: points.reduce((a, b) => (b.price <= a.price ? b : a)),
    high: points.reduce((a, b) => (b.price >= a.price ? b : a)),
    usualY: usual ? yOf(usual) : null,
  };
}

/** The reading nearest to a place on the plot, both in percent. */
export function nearestPoint(points: ChartPoint[], x: number): number {
  return points.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best), 0);
}

export interface ChartCopy {
  title: string;
  today: string;
  lowest: string;
  usual: string;
  highest: string;
  gap: string;
  slide: string;
}

export const CHART_COPY: Record<string, ChartCopy> = {
  en: { title: 'Price history', today: 'Today', lowest: 'Lowest', usual: 'Usual', highest: 'Highest', gap: 'Dashed line: days without a reading', slide: 'Move through the price history' },
  he: { title: 'היסטוריית מחיר', today: 'היום', lowest: 'הנמוך ביותר', usual: 'הרגיל', highest: 'הגבוה ביותר', gap: 'קו מקווקו: ימים בלי נתונים', slide: 'מעבר על היסטוריית המחיר' },
  fr: { title: 'Historique du prix', today: 'Aujourd’hui', lowest: 'Le plus bas', usual: 'Habituel', highest: 'Le plus haut', gap: 'Pointillés : jours sans relevé', slide: 'Parcourir l’historique du prix' },
  de: { title: 'Preisverlauf', today: 'Heute', lowest: 'Niedrigster', usual: 'Üblich', highest: 'Höchster', gap: 'Gestrichelt: Tage ohne Preis', slide: 'Durch den Preisverlauf gehen' },
  es: { title: 'Historial de precio', today: 'Hoy', lowest: 'Más bajo', usual: 'Habitual', highest: 'Más alto', gap: 'Línea discontinua: días sin dato', slide: 'Recorrer el historial de precio' },
  it: { title: 'Storico del prezzo', today: 'Oggi', lowest: 'Più basso', usual: 'Abituale', highest: 'Più alto', gap: 'Tratteggio: giorni senza dato', slide: 'Scorri lo storico del prezzo' },
  ru: { title: 'История цены', today: 'Сегодня', lowest: 'Минимум', usual: 'Обычно', highest: 'Максимум', gap: 'Пунктир: дни без данных', slide: 'Просмотр истории цены' },
};
