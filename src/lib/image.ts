import { bounds, cutOut, mainColor, type Pixels } from "./image-core";

const MAX = 900;

export interface Prepared {
  full: Blob;
  /** The garment on a transparent ground, when the backdrop was plain enough. */
  cut: Blob | null;
  color: string;
}

function canvasOf(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true })! };
}

async function encode(canvas: HTMLCanvasElement, alpha: boolean): Promise<Blob> {
  const as = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86));
  const webp = await as("image/webp");
  // Browsers that can't write WebP hand back a PNG instead.
  const blob = webp?.type === "image/webp" ? webp : await as(alpha ? "image/png" : "image/jpeg");
  if (!blob) throw new Error("This photo could not be processed");
  return blob;
}

/** Shrinks a photo, drops its location data, and finds the garment's colour. Runs in the browser. */
export async function preparePhoto(file: File): Promise<Prepared> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const heic = /hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type);
    throw new Error(
      heic ? `${file.name}: this browser can't open HEIC photos. Export it as JPEG first.` : `${file.name || "This file"} isn't a photo this browser can open.`,
    );
  }
  const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const { canvas, ctx } = canvasOf(w, h);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const px: Pixels = ctx.getImageData(0, 0, w, h);
  const full = await encode(canvas, false);

  const cut = cutOut(px);
  if (!cut) return { full, cut: null, color: mainColor(px) };
  const box = bounds(cut);
  const a = canvasOf(w, h);
  a.ctx.putImageData(new ImageData(new Uint8ClampedArray(cut.data), w, h), 0, 0);
  const b = canvasOf(box.w, box.h);
  b.ctx.drawImage(a.canvas, -box.x, -box.y);
  return { full, cut: await encode(b.canvas, true), color: mainColor(cut) };
}
