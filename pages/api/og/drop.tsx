import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { OgBrand, OgPrice, OgText } from '../../../components/OgBrand';
import { decodePoints } from '../../../lib/drop-card';
import { fetchImageAsDataUri } from '../../../lib/og-image';
import { sparklineSegments } from '../../../lib/verdict';

export const config = { runtime: 'edge' };

const SIZE = 1080;
const CHART = { w: 520, h: 190 };
const INK = '#141414';
const MUTED = '#8a8074';
const TEAL = '#1e8a7d';
const RED = '#dc2626';

const dayMonth = (day: string) => `${Number(day.slice(8, 10))}.${Number(day.slice(5, 7))}`;

/**
 * The picture of a Telegram drop post, 1080×1080 (lib/drop-card.ts writes the address): the seller's photo as it
 * is, and under it today's price, the earlier one and the prices we recorded. Hebrew, since that channel uses it.
 * Without the photo it answers 404, and the post goes out with the plain product photo.
 */
export default async function handler(req: NextRequest) {
  const q = new URL(req.url).searchParams;
  const price = Number(q.get('price'));
  const was = Number(q.get('was'));
  const drop = Number(q.get('drop'));
  const symbol = q.get('symbol') || '₪';
  const history = decodePoints(q.get('points'));
  const photo = await fetchImageAsDataUri(q.get('image'), new URL(req.url).origin);
  if (!photo || !(price > 0) || !(was > price) || !(drop > 0 && drop < 100) || history.length < 2) {
    return new Response('Not found', { status: 404 });
  }

  const { solid, gaps } = sparklineSegments(history, price, CHART.w, CHART.h, 14);
  const end = solid[solid.length - 1].split(' ').pop()!.split(',');
  const days = [history[0].day, history[history.length - 1].day];

  const card = new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#ffffff', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', height: 690, alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
          <img src={photo} alt="" width={SIZE} height={690} style={{ objectFit: 'contain' }} />
          <div style={{ position: 'absolute', top: 36, left: 36, display: 'flex', background: RED, color: '#ffffff', fontSize: 56, fontWeight: 800, padding: '10px 30px', borderRadius: 999 }}>
            -{drop}%
          </div>
        </div>
        <div style={{ display: 'flex', flex: 1, background: '#faf7f2', borderTop: '2px solid #e5e7eb', padding: '34px 48px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <svg width={CHART.w} height={CHART.h} viewBox={`0 0 ${CHART.w} ${CHART.h}`}>
              {gaps.map((p) => <polyline key={p} points={p} fill="none" stroke="#c9c1b6" strokeWidth="4" strokeDasharray="4 12" strokeLinecap="round" />)}
              {solid.map((p) => <polyline key={p} points={p} fill="none" stroke={TEAL} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />)}
              <circle cx={end[0]} cy={end[1]} r="12" fill={TEAL} />
            </svg>
            <div style={{ display: 'flex', justifyContent: 'space-between', width: CHART.w, marginTop: 10, fontSize: 28, color: MUTED }}>
              <span>{dayMonth(days[0])}</span>
              <OgText text="המחירים שרשמנו" rtl />
              <span>{dayMonth(days[1])}</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', fontSize: 104, fontWeight: 800, lineHeight: 1, color: INK }}>
                <OgPrice symbol={symbol} amount={price.toFixed(2)} size={104} color={INK} />
              </div>
              <div style={{ display: 'flex', marginTop: 14, fontSize: 48, color: MUTED, textDecoration: 'line-through' }}>
                <OgPrice symbol={symbol} amount={was.toFixed(2)} size={48} color={MUTED} struck />
              </div>
            </div>
            <OgBrand size={48} fontSize={34} gap={12} rtl />
          </div>
        </div>
      </div>
    ),
    { width: SIZE, height: SIZE }
  );
  // Rendered here, so a photo the decoder can't read is an answer Telegram can refuse, not an empty picture.
  try {
    return new Response(await card.arrayBuffer(), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, s-maxage=86400' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
