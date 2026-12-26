// Lifts today's products out of their photos and packs them on one sheet.
import * as THREE from 'three';
import { CLEAN, cutProduct } from '../../../lib/mall-cut';
import { STOCK, REGION } from './stock';

const N = 2560,
  COLS = 6,
  CELL = Math.floor(N / COLS),
  S = 480,
  /** The browser looks at a bigger copy than the server that chose the photo, so it is a little less strict. */
  GOOD = CLEAN * 0.9;
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const open = async (id) => {
  const r = await fetch(`/api/mall/photo?id=${id}&region=${REGION}`);
  if (!r.ok) throw new Error('no photo');
  return createImageBitmap(await r.blob());
};

/** A colour for the sides of a product's box: the one its photo has most of, deep enough to read as card. */
function cardColour(px) {
  const bins = new Map();
  for (let i = 0; i < px.length; i += 4 * 7) {
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]],
      most = Math.max(r, g, b),
      vivid = most - Math.min(r, g, b);
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5),
      q = bins.get(k) ?? [0, 0, 0, 0],
      w = 0.15 + vivid / 90 + (most < 30 ? -0.1 : 0);
    q[0] += r * w;
    q[1] += g * w;
    q[2] += b * w;
    q[3] += w;
    bins.set(k, q);
  }
  const [r, g, b, w] = [...bins.values()].sort((a, c) => c[3] - a[3])[0];
  return [r, g, b].map((v) => Math.pow(v / w / 255, 2.2) * 0.7 + 0.012);
}

/**
 * Every product gets a cell: its place on the sheet, its shape, and how it stands in the shop.
 * `cut` is the product itself. `pack` is a photo that shows more than the product, so it goes on
 * the front of a box, the way shops sell such things.
 */
export async function loadGoods() {
  const sheet = make(N, N),
    at = sheet.getContext('2d'),
    cells = {};
  await Promise.all(
    STOCK.map(async (d, i) => {
      const c = make(S, S),
        x = c.getContext('2d', { willReadFrequently: true });
      let box = null,
        side = [0.2, 0.17, 0.12];
      try {
        const pic = await open(d.id),
          k = Math.min(S / pic.width, S / pic.height),
          w = Math.round(pic.width * k),
          h = Math.round(pic.height * k);
        x.drawImage(pic, 0, 0, w, h);
        const im = x.getImageData(0, 0, w, h),
          cut = cutProduct(im.data, w, h);
        side = cardColour(im.data);
        if (cut && cut.score >= GOOD) {
          for (let p = 0; p < w * h; p++) im.data[p * 4 + 3] = cut.alpha[p];
          x.clearRect(0, 0, S, S);
          x.putImageData(im, 0, 0);
          box = cut.box;
        } else box = null;
        if (!box) box = [0, 0, w, h, 'pack'];
      } catch {
        x.fillStyle = '#e9e4d8';
        x.fillRect(0, 0, S, S);
        box = [0, 0, S, S, 'pack'];
      }
      const [bx, by, bw, bh, kind = 'cut'] = box,
        out = make(bw, bh);
      out.getContext('2d').drawImage(c, bx, by, bw, bh, 0, 0, bw, bh);
      d.pic = out.toDataURL('image/webp', 0.88);
      const s = (CELL - 9) / Math.max(bw, bh),
        w = Math.round(bw * s),
        h = Math.round(bh * s),
        X = (i % COLS) * CELL + 4,
        Y = Math.floor(i / COLS) * CELL + 4;
      at.imageSmoothingQuality = 'high';
      at.drawImage(out, X, Y, w, h);
      cells[d.kind] = [X / N, 1 - (Y + h) / N, (X + w) / N, 1 - Y / N, w / h, kind, side];
    }),
  );
  const atlas = new THREE.CanvasTexture(sheet);
  return { atlas, cells };
}
