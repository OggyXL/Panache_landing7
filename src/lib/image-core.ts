/** Pixel work on RGBA buffers, kept free of the DOM so it can be tested. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const dist = (d: Uint8ClampedArray, p: number, [r, g, b]: number[]) => Math.hypot((d[p] - r) * 0.9, (d[p + 1] - g) * 1.1, d[p + 2] - b);

function borderPixels({ width: w, height: h }: Pixels) {
  const out: number[] = [];
  for (let x = 0; x < w; x++) out.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) out.push(y * w, y * w + w - 1);
  return out;
}

/** The backdrop colour, if the photo's edges are mostly one colour. */
export function findBackdrop(px: Pixels): number[] | null {
  const border = borderPixels(px);
  const median = [0, 1, 2].map((c) => border.map((i) => px.data[i * 4 + c]).sort((a, b) => a - b)[border.length >> 1]);
  const near = border.filter((i) => dist(px.data, i * 4, median) < 42).length;
  return near / border.length > 0.72 ? median : null;
}

/**
 * Makes a plain backdrop transparent by flooding in from the edges, so light
 * areas inside the garment stay. Returns null when there is no clean backdrop.
 */
export function cutOut(px: Pixels): Pixels | null {
  const bg = findBackdrop(px);
  if (!bg) return null;
  const { width: w, height: h } = px;
  const data = new Uint8ClampedArray(px.data);
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const visit = (i: number) => {
    if (seen[i] || dist(px.data, i * 4, bg) >= 42) return;
    seen[i] = 1;
    stack.push(i);
  };
  borderPixels(px).forEach(visit);
  let cleared = 0;
  while (stack.length) {
    const i = stack.pop()!;
    data[i * 4 + 3] = 0;
    cleared++;
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  const share = cleared / (w * h);
  if (share < 0.04 || share > 0.94) return null;
  // Soften the one-pixel rim so the edge does not look jagged.
  for (let i = 0; i < w * h; i++) {
    if (seen[i]) continue;
    const x = i % w;
    const edge = (x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || (i >= w && seen[i - w]) || (i < w * (h - 1) && seen[i + w]);
    if (edge) data[i * 4 + 3] = 140;
  }
  return { data, width: w, height: h };
}

/** Smallest box around what is left after a cut-out. */
export function bounds({ data, width: w, height: h }: Pixels) {
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** The most common colour, weighted towards the middle of the photo. */
export function mainColor({ data, width: w, height: h }: Pixels): string {
  const bins = new Map<number, [n: number, r: number, g: number, b: number]>();
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2) {
      const p = (y * w + x) * 4;
      if (data[p + 3] < 200) continue;
      const weight = 1 - Math.min(0.85, Math.hypot(x / w - 0.5, y / h - 0.5) * 1.3);
      const key = ((data[p] >> 5) << 6) | ((data[p + 1] >> 5) << 3) | (data[p + 2] >> 5);
      const bin = bins.get(key) ?? [0, 0, 0, 0];
      bin[0] += weight;
      for (let c = 0; c < 3; c++) bin[c + 1] += data[p + c] * weight;
      bins.set(key, bin);
    }
  const best = [...bins.values()].sort((a, b) => b[0] - a[0])[0];
  if (!best) return "#8b8d92";
  return `#${[1, 2, 3].map((c) => Math.round(best[c] / best[0]).toString(16).padStart(2, "0")).join("")}`;
}
