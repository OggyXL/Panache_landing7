import { sampleItems } from "./sample";
import type { DayInput } from "./trips";
import type { Item } from "./types";

/** The sample wardrobe as shown on the public page. */
export const demoItems: Item[] = sampleItems.map((i, n) => ({ ...i, id: `s${n}`, sample: true, createdOn: "2026-01-01" }));

export const demoDays: DayInput[] = [
  { date: "2026-05-14", occasion: "work", high: 19, low: 12, rain: false },
  { date: "2026-05-15", occasion: "work", high: 17, low: 11, rain: true },
  { date: "2026-05-16", occasion: "casual", high: 20, low: 12, rain: false },
  { date: "2026-05-17", occasion: "casual", high: 22, low: 14, rain: false },
];
