import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { OgBrand, OgPrice, OgText } from '../../../components/OgBrand';
import { readChannelCard } from '../../../lib/channel-card';
import { fetchImageAsDataUri } from '../../../lib/og-image';

export const config = { runtime: 'edge' };

const SIZE = 1080;
const STRIP = 230;
const INK = '#141414';
const MUTED = '#8a8074';
const ORANGE = '#F97316';
const PAPER = '#faf7f2';

/** The line under the photos: what the post asks or says, and the brand. */
function Strip({ children }: { children: any }) {
  return (
    <div style={{ display: 'flex', height: STRIP, width: SIZE, background: PAPER, borderTop: '2px solid #e5e7eb', padding: '0 48px', alignItems: 'center', justifyContent: 'space-between' }}>
      <OgBrand size={48} fontSize={34} gap={12} rtl />
      {children}
    </div>
  );
}

const Question = ({ text }: { text: string }) => (
  <div style={{ display: 'flex', fontSize: 84, fontWeight: 800, color: INK }}><OgText text={text} rtl /></div>
);

const Photo = ({ src, w, h }: { src: string; w: number; h: number }) => (
  <img src={src} alt="" width={w} height={h} style={{ objectFit: 'contain' }} />
);

const Round = ({ text, size }: { text: string; size: number }) => (
  <div style={{ display: 'flex', width: size, height: size, borderRadius: 999, background: ORANGE, color: '#ffffff', fontSize: size * 0.6, fontWeight: 800, alignItems: 'center', justifyContent: 'center' }}>{text}</div>
);

const Bar = ({ label, value, width, color }: { label: string; value: number; width: number; color: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', height: 60 }}>
    <div style={{ display: 'flex', fontSize: 50, fontWeight: 800, color: INK, marginRight: 16 }}>{String(value)}</div>
    <div style={{ display: 'flex', width, height: 46, background: color, borderRadius: 8 }} />
    <div style={{ display: 'flex', width: 190, justifyContent: 'flex-end', fontSize: 34, color: MUTED }}><OgText text={label} rtl /></div>
  </div>
);

/**
 * The picture of the Hebrew channel's daily extra post, 1080×1080 (lib/channel-card.ts writes the address). It answers
 * 404 when a photo it needs is missing, and the post goes out with a plain product photo.
 */
export default async function handler(req: NextRequest) {
  const url = new URL(req.url);
  const card = readChannelCard(url.searchParams);
  const wanted = !card ? [] : card.kind === 'list' ? card.items.map((i) => i.image) : card.kind === 'versus' ? card.images : [card.image];
  const photos = await Promise.all(wanted.map((image) => fetchImageAsDataUri(image, url.origin)));
  if (!card || photos.some((p) => !p)) return new Response('Not found', { status: 404 });
  const [first, second] = photos as string[];
  const tall = SIZE - STRIP;

  const body = card.kind === 'list' ? (
    <div style={{ display: 'flex', flexDirection: 'row-reverse', flexWrap: 'wrap', width: SIZE, height: SIZE }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: 540, height: 360, background: PAPER, padding: 44, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', fontSize: 80, fontWeight: 800, lineHeight: 1.15, color: INK }}><OgText text={card.title} rtl maxChars={11} /></div>
        <OgBrand size={44} fontSize={32} gap={12} rtl />
      </div>
      {card.items.map((item, i) => (
        <div key={i} style={{ display: 'flex', position: 'relative', width: 540, height: 360, alignItems: 'center', justifyContent: 'center', border: '2px solid #f1ece4' }}>
          <Photo src={photos[i]!} w={500} h={340} />
          <div style={{ position: 'absolute', top: 18, right: 18, display: 'flex' }}><Round text={String(i + 1)} size={60} /></div>
          <div style={{ position: 'absolute', bottom: 18, left: 18, display: 'flex', background: INK, borderRadius: 14, padding: '6px 20px', fontSize: 44, fontWeight: 800, color: '#ffffff' }}>
            <OgPrice symbol="₪" amount={item.price.toFixed(2)} size={44} color="#ffffff" />
          </div>
        </div>
      ))}
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', width: SIZE, height: SIZE }}>
      <div style={{ display: 'flex', flexDirection: 'row-reverse', height: tall, alignItems: 'center', justifyContent: 'center' }}>
        {card.kind === 'versus' ? (
          [first, second].map((src, i) => (
            <div key={i} style={{ display: 'flex', position: 'relative', width: 540, height: tall, alignItems: 'center', justifyContent: 'center', borderLeft: i ? 'none' : '2px solid #e5e7eb' }}>
              <Photo src={src} w={530} h={760} />
              <div style={{ position: 'absolute', top: 30, right: 30, display: 'flex' }}><Round text={i ? 'ב' : 'א'} size={90} /></div>
            </div>
          ))
        ) : (
          <Photo src={first} w={SIZE} h={tall} />
        )}
      </div>
      <Strip>
        {card.kind === 'guess' && (
          <div style={{ display: 'flex', background: ORANGE, borderRadius: 999, padding: '4px 36px', fontSize: 84, fontWeight: 800, color: '#ffffff' }}>
            <OgPrice symbol="₪" amount="?" size={84} color="#ffffff" />
          </div>
        )}
        {card.kind === 'jump' ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', fontSize: 34, color: INK }}><OgText text="הזמנות ביום באליאקספרס" rtl /></div>
            <Bar label="בדרך כלל" value={card.usual} width={Math.max(8, Math.round((360 * card.usual) / card.now))} color="#c9c1b6" />
            <Bar label="עכשיו" value={card.now} width={360} color={ORANGE} />
          </div>
        ) : (
          <Question text={card.kind === 'guess' ? 'כמה זה עולה?' : 'מה עולה יותר?'} />
        )}
      </Strip>
    </div>
  );

  // Rendered here, so a photo the decoder can't read is an answer the sender can refuse, not an empty picture.
  try {
    const image = new ImageResponse(<div style={{ display: 'flex', width: '100%', height: '100%', background: '#ffffff', fontFamily: 'sans-serif' }}>{body}</div>, { width: SIZE, height: SIZE });
    return new Response(await image.arrayBuffer(), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, s-maxage=86400' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
