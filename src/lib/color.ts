import type { Pattern } from "./catalog";

export interface Tone {
  l: number;
  c: number;
  h: number;
}

/** sRGB hex to OKLCH: lightness 0-1, chroma, hue in degrees. */
export function toTone(hex: string): Tone {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  const L = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const M = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const S = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const l = 0.2104542553 * L + 0.793617785 * M - 0.0040720468 * S;
  const a = 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S;
  const bb = 0.0259040371 * L + 0.7825576 * M - 0.808675766 * S;
  return { l, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}

/** Black, white, grey, beige, navy and denim go with everything. */
export function isNeutral({ l, c, h }: Tone) {
  if (c < 0.045) return true;
  if (h > 235 && h < 285 && l < 0.52 && c < 0.13) return true; // navy, denim
  if (h > 40 && h < 100 && c < 0.085) return true; // beige, camel, brown
  return false;
}

export const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** How well two colours sit together, 0 (clash) to 1. */
export function harmony(a: Tone, b: Tone): number {
  const na = isNeutral(a);
  const nb = isNeutral(b);
  const contrast = Math.min(1, Math.abs(a.l - b.l) / 0.35);
  if (na && nb) return 0.72 + 0.23 * contrast;
  if (na || nb) return 0.82 + 0.13 * contrast;
  const gap = hueGap(a.h, b.h);
  const loud = Math.min(1, (a.c + b.c) / 0.36);
  if (gap < 20) return 0.62 + 0.3 * contrast; // tonal: needs a light and a dark
  if (gap < 55) return 0.72 - 0.12 * loud;
  if (gap > 145) return 0.74 - 0.2 * loud; // opposites: good when muted
  return 0.55 - 0.3 * loud;
}

export function patternFit(a: Pattern, b: Pattern) {
  if (a === "solid" || b === "solid") return 1;
  return a === b ? 0.35 : 0.5;
}

const FAMILIES = ["Black", "White", "Grey", "Beige", "Brown", "Red", "Pink", "Orange", "Yellow", "Green", "Blue", "Navy", "Purple"] as const;
export type ColorFamily = (typeof FAMILIES)[number];
export const COLOR_FAMILIES = FAMILIES;

export function colorFamily(hex: string): ColorFamily {
  const { l, c, h } = toTone(hex);
  if (l < 0.24 && c < 0.05) return "Black";
  if (c < 0.03) return l > 0.93 ? "White" : l < 0.3 ? "Black" : "Grey";
  if (h > 35 && h < 105 && c < 0.1) return l > 0.72 ? "Beige" : "Brown";
  if (h < 15 || h > 345) return l > 0.62 ? "Pink" : "Red";
  if (h < 38) return l > 0.74 ? "Pink" : "Red";
  if (h < 72) return l < 0.5 ? "Brown" : "Orange";
  if (h < 112) return "Yellow";
  if (h < 190) return "Green";
  if (h < 285) return l < 0.38 ? "Navy" : "Blue";
  if (h < 325) return "Purple";
  return l > 0.55 ? "Pink" : "Purple";
}

export const SWATCHES = [
  "#1c1c1e", "#ffffff", "#8b8d92", "#e3d5bd", "#b98a5a", "#6b4630", "#1f2a44", "#4a6c94", "#9dc3e6", "#2f7d6b",
  "#6f7d4c", "#f2c84b", "#e8793a", "#c5322d", "#7a1730", "#f0a9bd", "#d8478b", "#7a5ba6",
];
