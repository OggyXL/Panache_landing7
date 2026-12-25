import { coreKey, suggest, type Look } from "./engine";
import type { Item, PackExtra, TripDay } from "./types";

/** Days that already have pieces in `keep` stay as they are; the rest are planned around them. */
export type DayInput = Omit<TripDay, "itemIds"> & { keep?: string[] };

/** How many days a piece can be worn on one trip before it needs a wash. */
const LIMIT = (i: Item, light: boolean) => {
  if (i.category === "top") return light ? 2 : 1;
  if (i.category === "onepiece") return light ? 2 : 1;
  if (i.category === "bottom") return light ? 4 : 2;
  return Infinity;
};

/**
 * Dresses every day of a trip from as few pieces as reasonable: pieces already
 * packed earn points, worn-out ones drop out, and no outfit repeats.
 */
export function planTrip(items: Item[], days: DayInput[], packLight: boolean, seed = 0, avoid: string[] = []): TripDay[] {
  const uses = new Map<string, number>();
  const seen = new Set<string>(avoid);
  // Dress the pickiest occasions first so everyday days can reuse their pieces.
  const supply = (d: DayInput) => items.filter((i) => i.occasions.includes(d.occasion)).length;
  const result: TripDay[] = days.map(({ keep, ...d }) => ({ ...d, itemIds: keep ?? [] }));
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const { itemIds } of result) {
    if (!itemIds.length) continue;
    seen.add(coreKey(itemIds.flatMap((id) => byId.get(id) ?? [])));
    for (const id of itemIds) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const open = days.map((_, i) => i).filter((i) => !days[i].keep?.length);
  const order = open.sort((a, b) => supply(days[a]) - supply(days[b]) || a - b);

  for (const index of order) {
    const day = days[index];
    const near = new Set([...(result[index - 1]?.itemIds ?? []), ...(result[index + 1]?.itemIds ?? [])]);
    const bonus = (i: Item) => {
      const used = uses.get(i.id) ?? 0;
      let v = 0;
      if (used) v += packLight ? 1.6 : 0.8;
      if (near.has(i.id) && (i.category === "top" || i.category === "onepiece")) v -= 1.2;
      return v;
    };
    // Clothes in the wash today can be clean by departure.
    const base = { items: items.map((i) => ({ ...i, inWash: false })), entries: [], today: day.date, occasion: day.occasion, weather: day, seed, bonus };
    const free = base.items.filter((i) => (uses.get(i.id) ?? 0) < LIMIT(i, packLight));
    let look: Look | undefined =
      suggest({ ...base, items: free, skip: seen }, 1)[0] ??
      suggest({ ...base, items: free, skip: seen, relaxed: true }, 1)[0] ??
      suggest({ ...base, skip: seen }, 1)[0] ??
      suggest({ ...base, skip: seen, relaxed: true }, 1)[0] ??
      suggest({ ...base, relaxed: true }, 1)[0];
    if (!look) look = { items: [], score: 0, reasons: [] };
    seen.add(coreKey(look.items));
    for (const i of look.items) uses.set(i.id, (uses.get(i.id) ?? 0) + 1);
    result[index].itemIds = look.items.map((i) => i.id);
  }
  return result;
}

export const packingIds = (days: TripDay[]) => [...new Set(days.flatMap((d) => d.itemIds))];

export function defaultExtras(days: DayInput[]): PackExtra[] {
  const n = days.length;
  const cap = Math.min(n + 1, 8);
  const list = [`Underwear × ${cap}`, `Socks × ${Math.min(n, 7)}`, "Sleepwear", "Toiletries", "Chargers", "Medicines", "ID and tickets"];
  if (days.some((d) => d.rain)) list.push("Umbrella");
  if (days.some((d) => d.high >= 26)) list.push("Sunscreen");
  if (days.some((d) => d.low <= 5)) list.push("Gloves and warm hat");
  if (n > 7) list.push("Laundry bag and detergent");
  return list.map((label, i) => ({ id: `x${i}`, label, packed: false }));
}
