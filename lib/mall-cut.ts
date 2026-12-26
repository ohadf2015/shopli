/**
 * Lifts a product out of its photo, so the 3D mall can stand the thing itself on a table
 * instead of a picture of it. Pure and small: the photo route uses it to choose the best of a
 * product's own photos, and the browser uses it again to cut the chosen one out.
 *
 * Seller photos are a mix: some show the product on a plain background, most add words, badges,
 * size lines, people or a collage. Only the first kind can be cut out honestly. Words and lines
 * that do not touch the product are dropped, and nothing is drawn or filled in.
 */
export interface Cut {
  /** 0 is background, 255 is product, one value per pixel. */
  alpha: Uint8Array;
  /** The box around what was kept: left, top, width, height. */
  box: [number, number, number, number];
  /** 0 to 1: how clean a picture of one product this is. */
  score: number;
}

/** A photo that scores less stays a photo. */
export const CLEAN = 0.5;
/** The seller's main photo is the one to beat: another has to be clearly cleaner. */
const MAIN_FIRST = 0.88;
/** How much of its box a shape with straight sides fills. */
const PANEL = 0.94;
/** The width the limits below were set at. */
const LOOK = 240;
/** Parts at least this big next to the biggest one belong to the product, like the second glove. */
const SAME_SIZE = 0.3;

const far = (p: ArrayLike<number>, i: number, r: number, g: number, b: number) =>
  Math.max(Math.abs(p[i] - r), Math.abs(p[i + 1] - g), Math.abs(p[i + 2] - b));

/** The colour most of the rim has, and the share of the rim that has it. */
function rimColour(p: ArrayLike<number>, w: number, h: number) {
  const rim: number[] = [];
  for (let x = 0; x < w; x++) rim.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) rim.push(y * w, y * w + w - 1);
  const bins = new Map<number, number>();
  for (const i of rim) {
    const k = ((p[i * 4] >> 4) << 8) | ((p[i * 4 + 1] >> 4) << 4) | (p[i * 4 + 2] >> 4);
    bins.set(k, (bins.get(k) ?? 0) + 1);
  }
  const top = [...bins].sort((a, b) => b[1] - a[1])[0][0];
  const c = [((top >> 8) & 15) * 16 + 8, ((top >> 4) & 15) * 16 + 8, (top & 15) * 16 + 8];
  for (let pass = 0; pass < 2; pass++) {
    const sum = [0, 0, 0];
    let n = 0;
    for (const i of rim)
      if (far(p, i * 4, c[0], c[1], c[2]) < 24) {
        sum[0] += p[i * 4];
        sum[1] += p[i * 4 + 1];
        sum[2] += p[i * 4 + 2];
        n++;
      }
    if (n) for (let k = 0; k < 3; k++) c[k] = sum[k] / n;
  }
  const plain = rim.filter((i) => far(p, i * 4, c[0], c[1], c[2]) < 30).length / rim.length;
  return { rim, c, plain };
}

/** Groups of touching pixels of a mask: the group of each pixel, from 1, and the size of each group. */
function groups(mask: Uint8Array, w: number, h: number) {
  const id = new Int32Array(w * h);
  const size = [0];
  const q = new Int32Array(w * h);
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || id[s]) continue;
    const g = size.length;
    let head = 0;
    let tail = 0;
    q[tail++] = s;
    id[s] = g;
    while (head < tail) {
      const i = q[head++];
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < mask.length && mask[j] && !id[j]) {
          id[j] = g;
          q[tail++] = j;
        }
    }
    size.push(tail);
  }
  return { id, size };
}

/** Pixels whose whole neighbourhood is in the mask, or with `grow` any part of it. */
function morph(mask: Uint8Array, w: number, h: number, r: number, grow: boolean): Uint8Array {
  let from = mask;
  for (const step of [1, w]) {
    const to = new Uint8Array(from.length);
    for (let i = 0; i < from.length; i++) {
      const line = step === 1 ? i % w : (i / w) | 0;
      const last = step === 1 ? w - 1 : h - 1;
      let hit = grow ? 0 : 1;
      for (let k = -r; k <= r; k++) {
        const at = line + k;
        const v = at < 0 || at > last ? (grow ? 0 : 1) : from[i + k * step];
        if (grow ? v : !v) {
          hit = grow ? 1 : 0;
          break;
        }
      }
      to[i] = hit;
    }
    from = to;
  }
  return from;
}

export function cutProduct(p: ArrayLike<number>, w: number, h: number): Cut | null {
  const n = w * h;
  const { rim, c, plain } = rimColour(p, w, h);
  if (plain < 0.5) return null;

  // the background: what touches the rim and changes only slowly from its colour
  const out = new Uint8Array(n);
  const q = new Int32Array(n);
  // in a bigger copy of a photo, neighbours differ less
  const slow = 5 * Math.min(1, LOOK / w);
  let tail = 0;
  for (const i of rim)
    if (!out[i] && far(p, i * 4, c[0], c[1], c[2]) < 30) {
      out[i] = 1;
      q[tail++] = i;
    }
  for (let head = 0; head < tail; head++) {
    const i = q[head];
    const x = i % w;
    for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= n || out[j]) continue;
      const off = far(p, j * 4, c[0], c[1], c[2]);
      if (off < 9 || (off < 54 && far(p, j * 4, p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) < slow)) {
        out[j] = 1;
        q[tail++] = j;
      }
    }
  }
  const thing = new Uint8Array(n);
  for (let i = 0; i < n; i++) thing[i] = out[i] ? 0 : 1;
  // openings you can see the background through, like a handle
  const same = new Uint8Array(n);
  for (let i = 0; i < n; i++) same[i] = thing[i] && far(p, i * 4, c[0], c[1], c[2]) < 3 ? 1 : 0;
  const holes = groups(same, w, h);
  for (let i = 0; i < n; i++) if (holes.id[i] && holes.size[holes.id[i]] > n * 0.003) thing[i] = 0;

  // words, badges and size lines are thin or small, and stand apart from the product
  const r = Math.max(1, Math.round(w / 170));
  const core = groups(morph(thing, w, h, r, false), w, h);
  // a panel with straight sides is a chart or another picture, not the product
  const edge = core.size.map(() => [w, h, 0, 0]);
  for (let i = 0; i < n; i++) {
    const e = edge[core.id[i]];
    const x = i % w;
    const y = (i / w) | 0;
    e[0] = Math.min(e[0], x);
    e[1] = Math.min(e[1], y);
    e[2] = Math.max(e[2], x);
    e[3] = Math.max(e[3], y);
  }
  const panel = core.size.map((s, g) => g > 0 && s > PANEL * (edge[g][2] - edge[g][0] + 1) * (edge[g][3] - edge[g][1] + 1));
  const sizes = core.size.map((s, g) => (panel[g] ? 0 : s));
  const most = Math.max(...sizes);
  if (most < n * 0.03) return null;
  const kept = new Uint8Array(n);
  const parts = sizes.filter((s) => s >= most * SAME_SIZE).length;
  let area = 0;
  let all = 0;
  for (let i = 0; i < n; i++) {
    all += thing[i];
    if (core.id[i] && sizes[core.id[i]] >= most * SAME_SIZE) kept[i] = 1;
  }
  // a big coloured number that touches the product: one flat, loud colour, with background nearly all round it
  const loud = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const [R, G, B] = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]];
    if (kept[i] && Math.max(R, G, B) - Math.min(R, G, B) > 170) loud[i] = 1;
  }
  const signs = groups(loud, w, h);
  const near = (i: number) => i >= 0 && i < n && far(p, i * 4, c[0], c[1], c[2]) < 45;
  const gone = new Uint8Array(n);
  const rimOf = signs.size.map(() => [0, 0]);
  for (let i = 0; i < n; i++) {
    const g = signs.id[i];
    const x = i % w;
    if (!g || x < 3 || x > w - 4 || i < w * 3 || i >= n - w * 3) continue;
    for (const d of [-1, 1, -w, w]) {
      if (signs.id[i + d] === g) continue;
      rimOf[g][0]++;
      if (near(i + d * 3) || near(i + d * 5)) rimOf[g][1]++;
    }
  }
  for (let i = 0; i < n; i++) {
    const g = signs.id[i];
    if (g && signs.size[g] < most * 0.2 && signs.size[g] > n * 0.002 && rimOf[g][1] > rimOf[g][0] * 0.7) gone[i] = 1;
  }
  const round = morph(gone, w, h, r * 2 + 1, true);
  for (let i = 0; i < n; i++) {
    const [R, G, B] = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]];
    if (round[i] && (gone[i] || Math.max(R, G, B) - Math.min(R, G, B) > 60 || near(i))) kept[i] = thing[i] = 0;
  }
  const whole = morph(kept, w, h, r + 1, true);
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  let skin = 0;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!whole[i] || !thing[i]) continue;
    mask[i] = 1;
    area++;
    const x = i % w;
    const y = (i / w) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    const [R, G, B] = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]];
    // skin is smooth, while wood and rope of the same colour are not
    if (R > 95 && R > G + 12 && G > B + 4 && R - B > 24 && R - B < 110 && R - G < 70 && x > 2 && y > 2)
      if (far(p, (i - 3) * 4, R, G, B) < 12 && far(p, (i - 3 * w) * 4, R, G, B) < 12) skin++;
  }
  if (!area) return null;
  let cutOff = 0;
  for (const i of rim) cutOff += mask[i];
  // a photo inside the photo has a long upright side, and a torn outline is a bad cut
  const upright = new Uint16Array(w + 1);
  let outline = 0;
  for (let i = 0; i < n; i++) {
    const x = i % w;
    const y = (i / w) | 0;
    if (x && mask[i] !== mask[i - 1]) upright[x]++;
    if (!mask[i]) continue;
    if ((x && !mask[i - 1]) || (x < w - 1 && !mask[i + 1]) || (y && !mask[i - w]) || (y < h - 1 && !mask[i + w])) outline++;
  }
  // where the product fades into the background, the cut ran along a line that is not there
  let faint = 0;
  let sides = 0;
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const x = i % w;
    const y = (i / w) | 0;
    if (x < 4 || y < 4 || x > w - 5 || y > h - 5) continue;
    for (const d of [-1, 1, -w, w]) {
      if (mask[i + d]) continue;
      sides++;
      const [a, b] = [(i - d * 2) * 4, (i + d * 3) * 4];
      if (far(p, a, p[b], p[b + 1], p[b + 2]) < 12) faint++;
    }
  }
  let straight = 0;
  for (let x = 1; x < w; x++) straight = Math.max(straight, (upright[x] + upright[x + 1]) / h);
  const torn = outline / Math.sqrt(area);

  // the edge fades over one pixel, so it does not look cut with scissors
  const alpha = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const x = i % w;
    const y = (i / w) | 0;
    let open = 0;
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) {
        const X = x + a;
        const Y = y + b;
        if (X >= 0 && Y >= 0 && X < w && Y < h && !mask[Y * w + X]) open++;
      }
    alpha[i] = open > 4 ? 0 : 255 - open * 44;
  }

  const fill = area / n;
  const soft = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const score =
    soft(plain, 0.5, 0.86) *
    soft(fill, 0.03, 0.14) *
    (1 - soft(fill, 0.72, 0.9)) *
    // what was dropped: a few words are fine, a page of them is not a picture of a product
    (1 - 0.6 * soft(1 - area / all, 0.08, 0.5)) *
    (1 - 0.7 * soft(cutOff / rim.length, 0.03, 0.22)) *
    (1 - 0.8 * soft(skin / area, 0.25, 0.6)) *
    (1 - soft(straight, 0.38, 0.5)) *
    (1 - 0.5 * soft(torn, 7, 12)) *
    (1 - 0.7 * soft(faint / Math.max(1, sides), 0.1, 0.35)) *
    (parts > 2 ? 0.7 : 1);
  return { alpha, box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], score };
}

/** Which of a product's photos to cut out, given how each one scored. None when no photo is clean enough. */
export function cleanest(scores: Array<number | null>): number | null {
  let best: number | null = null;
  let top = 0;
  scores.forEach((s, i) => {
    const v = (s ?? 0) * (i ? MAIN_FIRST : 1);
    if (v >= CLEAN && v > top) [best, top] = [i, v];
  });
  return best;
}
