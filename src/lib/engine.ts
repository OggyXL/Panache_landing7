import type { Occasion } from "./catalog";
import { harmony, patternFit, toTone, type Tone } from "./color";
import { daysBetween } from "./dates";
import type { DayWeather, Entry, Item } from "./types";

export interface Look {
  items: Item[];
  score: number;
  reasons: string[];
}

export interface Context {
  items: Item[];
  entries: Entry[];
  today: string;
  occasion: Occasion;
  weather?: DayWeather | null;
  /** Changes the pick order without changing what counts as a good outfit. */
  seed?: number;
  /** Every outfit must contain these pieces. */
  include?: string[];
  /** Outfits already shown or rejected. */
  skip?: Set<string>;
  /** Extra points per piece, used by the trip planner. */
  bonus?: (item: Item) => number;
  /** Let pieces without the occasion tag in, at a penalty. */
  relaxed?: boolean;
  /** Whether bags and accessories are added. */
  extras?: boolean;
}

/** Same pieces, same key, whatever the order. */
export const lookKey = (ids: string[]) => [...ids].sort().join("|");
const isCore = (i: Item) => i.category === "top" || i.category === "bottom" || i.category === "onepiece" || i.category === "shoes";
/** The pieces that make two outfits feel different: a new belt does not count. */
export const coreKey = (items: Item[]) => lookKey(items.filter(isCore).map((i) => i.id));

const toneCache = new Map<string, Tone>();
const tone = (hex: string) => {
  let v = toneCache.get(hex);
  if (!v) toneCache.set(hex, (v = toTone(hex)));
  return v;
};

/** Pairs of types that rarely look right together, whatever their colours. */
const ODD: Partial<Record<Item["type"], Item["type"][]>> = {
  saree: ["boots", "sneakers", "blazer", "jacket", "hoodie", "backpack", "hat"],
  gown: ["boots", "sneakers", "jacket", "hoodie", "cardigan", "backpack", "tote", "hat"],
  kurta: ["boots", "shorts", "skirt", "blazer", "hat"],
  shorts: ["heels", "boots", "loafers", "blazer", "coat"],
  leggings: ["blazer", "loafers", "heels"],
  trousers: ["hoodie", "tank", "sandals", "backpack"],
  sneakers: ["blouse"],
  sandals: ["coat", "blazer", "sweater", "hoodie"],
};
const odd = (a: Item, b: Item) => !!(ODD[a.type]?.includes(b.type) || ODD[b.type]?.includes(a.type));
/** Drops odd partners for the base, unless nothing else is left. */
function suited<T>(options: T[], base: Item[], piece: (o: T) => Item): T[] {
  const good = options.filter((o) => !base.some((b) => odd(b, piece(o))));
  return good.length ? good : options;
}

export function pairFit(a: Item, b: Item) {
  return harmony(tone(a.color), tone(b.color)) * patternFit(a.pattern, b.pattern) * (odd(a, b) ? 0.5 : 1);
}
/** Below this, a pair reads as a clash. */
export const CLASH = 0.45;

/** Insulation an outfit should add up to at a given temperature. */
export const warmthNeed = (temp: number) => Math.min(10.5, Math.max(2, 2 + (26 - temp) * 0.32));
export function warmthOf(items: Item[]) {
  let sum = 0;
  for (const i of items) {
    if (i.category === "onepiece") sum += i.warmth * 2;
    else if (i.category === "top" || i.category === "bottom") sum += i.warmth;
    else if (i.category === "outer") sum += i.warmth * 1.4;
    else if (i.type === "scarf") sum += 0.7;
  }
  return sum;
}
/** People dress for the day, not for the night-time low. */
export const dayTemp = (w: DayWeather) => w.high * 0.7 + w.low * 0.3;

export function lastWornMap(entries: Entry[]) {
  const map = new Map<string, string>();
  for (const e of entries) {
    if (!e.worn) continue;
    for (const id of e.itemIds) if (!map.has(id) || map.get(id)! < e.date) map.set(id, e.date);
  }
  return map;
}

/** Small repeatable number from a string, 0-1. */
function hash(s: string, seed: number) {
  let h = 2166136261 ^ Math.imul(seed + 1, 2654435761);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const top = <T,>(list: T[], n: number, score: (x: T) => number) =>
  list
    .map((x) => [score(x), x] as const)
    .sort((a, b) => b[0] - a[0])
    .slice(0, n)
    .map((x) => x[1]);

export function wearable(items: Item[]) {
  return items.filter((i) => !i.archived && !i.inWash);
}

/** Ranks outfits from the wearer's own clothes, best first and varied. */
export function suggest(ctx: Context, count = 3): Look[] {
  const { occasion, today, weather, seed = 0, relaxed = false, extras = true } = ctx;
  const include = new Set(ctx.include ?? []);
  const forced = ctx.items.filter((i) => include.has(i.id) && !i.archived);
  if (forced.length < include.size) return [];

  const allowed = [
    ...forced,
    ...wearable(ctx.items).filter((i) => !include.has(i.id) && (relaxed || i.occasions.includes(occasion))),
  ];
  const last = lastWornMap(ctx.entries);
  const worn = new Set<string>();
  const byId = new Map(ctx.items.map((i) => [i.id, i]));
  for (const e of ctx.entries) if (e.worn) worn.add(coreKey(e.itemIds.flatMap((id) => byId.get(id) ?? [])));

  const rest = (i: Item) => {
    const d = last.get(i.id);
    return d ? Math.min(1, Math.max(0, daysBetween(d, today)) / 30) : 1;
  };
  const solo = new Map(
    allowed.map((i) => {
      // Shoes, coats and bags are worn day after day, so resting them matters less.
      const w = i.category === "top" || i.category === "onepiece" ? 1 : i.category === "bottom" ? 0.6 : 0.25;
      const wornYesterday = last.has(i.id) && daysBetween(last.get(i.id)!, today) <= 1;
      return [
        i.id,
        rest(i) * w * 0.9 -
          (wornYesterday ? w : 0) +
          (i.favourite ? 0.15 : 0) +
          (i.occasions.includes(occasion) ? 0 : -0.8) +
          (ctx.bonus?.(i) ?? 0),
      ];
    }),
  );
  const own = (i: Item) => solo.get(i.id)!;

  const pick = (c: Item["category"]) => {
    const f = forced.filter((i) => i.category === c);
    return f.length ? f : allowed.filter((i) => i.category === c);
  };
  const forcedCats = new Set(forced.map((i) => i.category));
  // Two forced tops (a tee under a shirt) are worn together, not chosen between.
  const layered = (c: Item["category"]) => {
    const f = forced.filter((i) => i.category === c);
    return f.length > 1 ? [f] : pick(c).map((i) => [i]);
  };

  const bases: Item[][] = [];
  if (!forcedCats.has("onepiece")) for (const t of layered("top")) for (const b of layered("bottom")) bases.push([...t, ...b]);
  if (!forcedCats.has("top") && !forcedCats.has("bottom")) for (const o of layered("onepiece")) bases.push(o);

  const need = weather ? warmthNeed(dayTemp(weather)) : null;
  const fit = (items: Item[]) => {
    let min = 1;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const f = pairFit(items[i], items[j]);
        min = Math.min(min, f);
        sum += f;
        n++;
      }
    return n ? (sum / n) * 0.6 + min * 0.4 : 0.8;
  };
  const basic = (items: Item[]) => {
    const warm = warmthOf(items);
    // Too hot cannot be fixed by adding a layer; too cold can.
    const heat = need === null ? 0 : Math.max(0, warm - need) * 0.35 + Math.max(0, need - warm - 4.2) * 0.35;
    return fit(items) * 3 + items.reduce((s, i) => s + own(i), 0) / items.length - heat + hash(lookKey(items.map((i) => i.id)), seed) * 0.35;
  };

  const shoes = layered("shoes");
  const outers = pick("outer");
  const looks: Look[] = [];

  for (const base of top(bases, 90, basic)) {
    const shoeScore = (s: Item[]) => {
      let v = fit([...base, ...s]) * 3 + own(s[0]);
      if (weather?.rain && !s[0].rainproof) v -= s[0].type === "sandals" || s[0].type === "heels" ? 1 : 0.2;
      if (need !== null && need > 5 && s[0].warmth === 1) v -= 0.6;
      if (need !== null && need < 3 && s[0].warmth === 3) v -= 0.6;
      return v;
    };
    const shoeOptions: Item[][] = shoes.length ? top(suited(shoes, base, (s) => s[0]), 2, shoeScore) : [[]];
    for (const shoe of shoeOptions) {
      const items = [...base, ...shoe];

      const short = need === null ? 0 : need - warmthOf(items);
      const wet = !!weather?.rain;
      const forcedOuter = forcedCats.has("outer");
      if (forcedOuter) items.push(...forced.filter((i) => i.category === "outer"));
      else if (outers.length && (short > 1.4 || (wet && outers.some((o) => o.rainproof)))) {
        items.push(
          top(suited(outers, base, (o) => o), 1, (o) => fit([...base, o]) * 2 + own(o) - Math.abs(short - o.warmth * 1.4) * 0.5 + (o.rainproof ? (wet ? 4 : -0.8) : 0))[0],
        );
      }
      if (extras) {
        const bags = pick("bag");
        if (forcedCats.has("bag")) items.push(...bags);
        else if (bags.length) items.push(top(bags, 1, (b) => fit([...base, b]) + own(b))[0]);
        const acc = forced.filter((i) => i.category === "accessory");
        const free = allowed.filter(
          (i) =>
            i.category === "accessory" &&
            !include.has(i.id) &&
            (i.type !== "scarf" || (need !== null && need > 5)) &&
            (i.type !== "sunglasses" || !wet),
        );
        if (acc.length) items.push(...acc);
        else if (free.length) items.push(top(free, 1, (a) => fit([...base, a]) + own(a))[0]);
      } else {
        items.push(...forced.filter((i) => i.category === "bag" || i.category === "accessory"));
      }

      const fresh = !worn.has(coreKey(items));
      const gap = need === null ? 0 : Math.abs(need - warmthOf(items));
      const score =
        fit(items) * 3 +
        base.reduce((s, i) => s + own(i), 0) / base.length +
        (shoe[0] ? own(shoe[0]) * 0.5 : 0) +
        (fresh ? 0.35 : 0) -
        Math.max(0, gap - 1) * 0.3 +
        hash(lookKey(items.map((i) => i.id)), seed) * 0.35;
      looks.push({ items, score, reasons: explain(items, fresh, last, ctx) });
    }
  }

  // Greedy choice that marks down outfits sharing pieces with ones already picked.
  const out: Look[] = [];
  const used = new Map<string, number>();
  const pool = looks.filter((l) => !ctx.skip?.has(coreKey(l.items)));
  while (out.length < count && pool.length) {
    let best = -1;
    let bestScore = -Infinity;
    pool.forEach((l, i) => {
      let s = l.score;
      for (const x of l.items)
        if (!include.has(x.id)) s -= (used.get(x.id) ?? 0) * (x.category === "top" || x.category === "onepiece" ? 0.8 : isCore(x) ? 0.4 : 0.1);
      if (s > bestScore) [best, bestScore] = [i, s];
    });
    const [chosen] = pool.splice(best, 1);
    if (out.some((o) => coreKey(o.items) === coreKey(chosen.items))) continue;
    out.push(chosen);
    for (const x of chosen.items) used.set(x.id, (used.get(x.id) ?? 0) + 1);
  }
  return out;
}

/** Tries the occasion first, then falls back to anything that works. */
export function suggestOrRelax(ctx: Context, count = 3): { looks: Look[]; relaxed: boolean } {
  const looks = suggest(ctx, count);
  if (looks.length) return { looks, relaxed: false };
  return { looks: suggest({ ...ctx, relaxed: true }, count), relaxed: true };
}

function explain(items: Item[], fresh: boolean, last: Map<string, string>, { today, weather, occasion }: Context) {
  const out: string[] = [];
  const core = items.filter((i) => isCore(i) && i.category !== "shoes");
  if (fresh && items.some((i) => last.has(i.id))) out.push("You haven't worn this combination before");
  const never = core.find((i) => !last.has(i.id));
  const rested = core
    .filter((i) => last.has(i.id))
    .map((i) => [daysBetween(last.get(i.id)!, today), i] as const)
    .sort((a, b) => b[0] - a[0])[0];
  if (rested && rested[0] >= 14) out.push(`${rested[1].name} hasn't been out for ${rested[0]} days`);
  else if (never && last.size) out.push(`First wear for ${never.name}`);
  if (weather?.rain && items.some((i) => i.rainproof)) out.push("Ready for rain");
  else if (weather && Math.abs(warmthNeed(dayTemp(weather)) - warmthOf(items)) <= 1.5) out.push("Right warmth for the day");
  if (out.length < 2) {
    const tones = core.map((i) => tone(i.color));
    if (tones.length > 1 && fitAll(core) > 0.8) out.push("Colours that sit well together");
  }
  const off = items.filter((i) => !i.occasions.includes(occasion));
  if (off.length) out.unshift(`${off[0].name} isn't tagged for this occasion`);
  return out.slice(0, 3);
}
function fitAll(items: Item[]) {
  let min = 1;
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) min = Math.min(min, pairFit(items[i], items[j]));
  return min;
}

const shareOccasion = (a: Item, b: Item, c?: Item) => a.occasions.some((o) => b.occasions.includes(o) && (!c || c.occasions.includes(o)));

/** Number of distinct top + bottom + shoes (or one-piece + shoes) outfits whose pieces go together. */
export function countOutfits(items: Item[], withItem?: string) {
  const live = items.filter((i) => !i.archived);
  const by = (c: Item["category"]) => live.filter((i) => i.category === c);
  const shoes = by("shoes");
  const ok = (a: Item, b: Item) => pairFit(a, b) >= CLASH && shareOccasion(a, b);
  const shoeFit = new Map<string, Set<string>>();
  for (const s of shoes) shoeFit.set(s.id, new Set(live.filter((i) => i !== s && ok(s, i)).map((i) => i.id)));
  let n = 0;
  const hit = (...ids: (string | undefined)[]) => !withItem || ids.includes(withItem);
  const tops = by("top");
  const bottoms = by("bottom");
  for (const t of tops)
    for (const b of bottoms) {
      if (!ok(t, b)) continue;
      if (!shoes.length) n += hit(t.id, b.id) ? 1 : 0;
      for (const s of shoes) {
        const f = shoeFit.get(s.id)!;
        if (f.has(t.id) && f.has(b.id) && shareOccasion(t, b, s) && hit(t.id, b.id, s.id)) n++;
      }
    }
  for (const o of by("onepiece")) {
    if (!shoes.length) n += hit(o.id) ? 1 : 0;
    for (const s of shoes) if (shoeFit.get(s.id)!.has(o.id) && hit(o.id, s.id)) n++;
  }
  return n;
}

/** What is missing before outfits can be made at all. */
export function missingForOutfits(items: Item[]) {
  const live = wearable(items);
  const has = (c: Item["category"]) => live.some((i) => i.category === c);
  if (has("onepiece") || (has("top") && has("bottom"))) return null;
  if (has("top")) return "a bottom";
  if (has("bottom")) return "a top";
  return "a top and a bottom, or a dress";
}
