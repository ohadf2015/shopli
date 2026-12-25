// Cuts today's product photos out of their white backgrounds and packs them on one sheet.
import * as THREE from 'three';
import { STOCK, REGION } from './stock';
const N = 2048,
  COLS = 6,
  CELL = Math.floor(N / COLS),
  S = 480;
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const open = async (id) => {
  const r = await fetch(`/api/mall/photo?id=${id}&region=${REGION}`);
  if (!r.ok) throw new Error('no photo');
  return createImageBitmap(await r.blob());
};
/** Clears white that touches the edge. A photo with another background keeps it and gets a frame. */
export function cutOut(px, w, h) {
  const n = w * h,
    seen = new Uint8Array(n),
    q = new Int32Array(n),
    pale = (i) => {
      const r = px[i * 4],
        g = px[i * 4 + 1],
        b = px[i * 4 + 2];
      return Math.min(r, g, b) > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 14;
    };
  let tail = 0,
    edge = 0,
    white = 0;
  const push = (i) => {
    if (!seen[i] && pale(i)) {
      seen[i] = 1;
      q[tail++] = i;
    }
  };
  const rim = (i) => {
    edge++;
    if (pale(i)) white++;
    push(i);
  };
  for (let x = 0; x < w; x++) {
    rim(x);
    rim((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    rim(y * w);
    rim(y * w + w - 1);
  }
  if (white / edge < 0.72) return null;
  for (let head = 0; head < tail; head++) {
    const i = q[head],
      x = i % w;
    if (x) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < n - w) push(i + w);
  }
  if (tail > n * 0.94) return null;
  let x0 = w,
    y0 = h,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (seen[i]) {
        px[i * 4 + 3] = 0;
        continue;
      }
      let c = 0;
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++) {
          const X = x + a,
            Y = y + b;
          if (X < 0 || Y < 0 || X >= w || Y >= h || seen[Y * w + X]) c++;
        }
      px[i * 4 + 3] = c > 4 ? 0 : 255 - c * 40;
      if (c < 5) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
  return x1 - x0 < 20 || y1 - y0 < 20 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
export async function loadGoods() {
  const sheet = make(N, N),
    at = sheet.getContext('2d'),
    cells = {};
  await Promise.all(
    STOCK.map(async (d, i) => {
      const c = make(S, S),
        x = c.getContext('2d', { willReadFrequently: true });
      let box = null;
      try {
        const pic = await open(d.id),
          k = Math.min(S / pic.width, S / pic.height),
          w = pic.width * k,
          h = pic.height * k;
        x.fillStyle = '#fff';
        x.fillRect(0, 0, S, S);
        x.drawImage(pic, (S - w) / 2, (S - h) / 2, w, h);
        const im = x.getImageData(0, 0, S, S);
        box = cutOut(im.data, S, S);
        if (box) x.putImageData(im, 0, 0);
      } catch {
        x.fillStyle = '#e9e4d8';
        x.fillRect(0, 0, S, S);
      }
      const kind = box ? 'cut' : 'frame',
        [bx, by, bw, bh] = box || [S * 0.03, S * 0.03, S * 0.94, S * 0.94],
        out = make(Math.round(bw), Math.round(bh));
      out.getContext('2d').drawImage(c, bx, by, bw, bh, 0, 0, out.width, out.height);
      d.pic = out.toDataURL('image/webp', 0.88);
      const s = (CELL - 9) / Math.max(bw, bh),
        w = Math.round(bw * s),
        h = Math.round(bh * s),
        X = (i % COLS) * CELL + 4,
        Y = Math.floor(i / COLS) * CELL + 4;
      at.drawImage(out, X, Y, w, h);
      cells[d.kind] = [X / N, 1 - (Y + h) / N, (X + w) / N, 1 - Y / N, w / h, kind];
    }),
  );
  const atlas = new THREE.CanvasTexture(sheet);
  return { atlas, cells };
}
