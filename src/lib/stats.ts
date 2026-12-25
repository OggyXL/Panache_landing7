import { CATEGORIES } from "./catalog";
import { addDays, daysBetween } from "./dates";
import { coreKey } from "./engine";
import type { Entry, Item } from "./types";

export interface Usage {
  count: number;
  last: string | null;
  dates: string[];
}

/** Wear history per piece. Two outfits on one day count as one wear. */
export function usageMap(entries: Entry[]): Map<string, Usage> {
  const days = new Map<string, Set<string>>();
  for (const e of entries) {
    if (!e.worn) continue;
    for (const id of e.itemIds) {
      if (!days.has(id)) days.set(id, new Set());
      days.get(id)!.add(e.date);
    }
  }
  return new Map(
    [...days].map(([id, set]) => {
      const dates = [...set].sort().reverse();
      return [id, { count: dates.length, last: dates[0] ?? null, dates }];
    }),
  );
}
export const NO_USAGE: Usage = { count: 0, last: null, dates: [] };

export const costPerWear = (item: Item, u: Usage) => (item.cost === null ? null : item.cost / Math.max(1, u.count));

/** Pieces that have sat unworn for the given number of days, longest first. */
export function forgotten(items: Item[], entries: Entry[], today: string, days = 30) {
  const usage = usageMap(entries);
  return items
    .filter((i) => !i.archived)
    .map((item) => {
      const last = usage.get(item.id)?.last ?? null;
      return { item, last, idle: daysBetween(last ?? item.createdOn, today) };
    })
    .filter((x) => x.idle >= days)
    .sort((a, b) => b.idle - a.idle);
}

export function summary(items: Item[], entries: Entry[], today: string, windowDays: number) {
  const live = items.filter((i) => !i.archived);
  const from = addDays(today, -windowDays + 1);
  const recent = entries.filter((e) => e.worn && e.date >= from && e.date <= today);
  const usage = usageMap(recent);
  const byId = new Map(items.map((i) => [i.id, i]));
  const combos = new Set(recent.map((e) => coreKey(e.itemIds.flatMap((id) => byId.get(id) ?? []))).filter(Boolean));
  const used = live.filter((i) => usage.has(i.id)).length;
  return {
    pieces: live.length,
    used,
    share: live.length ? used / live.length : 0,
    daysLogged: new Set(recent.map((e) => e.date)).size,
    combos: combos.size,
    byCategory: CATEGORIES.map((c) => {
      const own = live.filter((i) => i.category === c.id);
      return { ...c, total: own.length, used: own.filter((i) => usage.has(i.id)).length };
    }).filter((c) => c.total),
    ranked: live
      .map((item) => ({ item, count: usage.get(item.id)?.count ?? 0 }))
      .sort((a, b) => b.count - a.count || a.item.name.localeCompare(b.item.name)),
  };
}
