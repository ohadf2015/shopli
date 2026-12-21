import { inflateSync } from 'node:zlib';

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const MAX_SIDE = 1024;

/** Reads an 8-bit, non-interlaced PNG as RGBA on white, the forms AliExpress's thumbnails come in; throws on any other. */
export function decodePng(file: Buffer): { data: Uint8Array; width: number; height: number } {
  if (file.length < 33 || file.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const kind = file[25];
  const step = CHANNELS[kind];
  if (file[24] !== 8 || !step || file[28] !== 0 || !width || !height || width > MAX_SIDE || height > MAX_SIDE) throw new Error('unsupported PNG');
  const parts: Buffer[] = [];
  let palette: Uint8Array = new Uint8Array();
  let fade: Uint8Array = new Uint8Array();
  for (let at = 8; at + 12 <= file.length; ) {
    const size = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + size);
    if (type === 'IDAT') parts.push(body);
    if (type === 'PLTE') palette = body;
    if (type === 'tRNS') fade = body;
    at += size + 12;
  }
  const row = width * step;
  const raw = inflateSync(Buffer.concat(parts), { maxOutputLength: (row + 1) * height });
  if (raw.length < (row + 1) * height) throw new Error('short PNG');
  const px = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x >= step ? px[y * row + x - step] : 0;
      const up = y ? px[(y - 1) * row + x] : 0;
      const corner = y && x >= step ? px[(y - 1) * row + x - step] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      px[y * row + x] = raw[y * (row + 1) + 1 + x] + guess;
    }
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = i * step;
    const grey = kind === 0 || kind === 4;
    const from = kind === 3 ? palette : px;
    const o = kind === 3 ? px[i] * 3 : p;
    const alpha = kind === 6 ? px[p + 3] : kind === 4 ? px[p + 1] : kind === 3 ? fade[px[i]] ?? 255 : 255;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(((from[grey ? o : o + c] ?? 0) * alpha + 255 * (255 - alpha)) / 255);
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}
