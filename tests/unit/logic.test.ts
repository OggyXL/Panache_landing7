import { describe, expect, it } from "vitest";
import { colorFamily, harmony, toTone } from "@/lib/color";
import { addDays, dateRange, daysBetween, isISODate, weekStart } from "@/lib/dates";
import { demoDays } from "@/lib/demo";
import { bounds, cutOut, mainColor, type Pixels } from "@/lib/image-core";
import { itemInput } from "@/lib/schemas";
import { sampleItems, sampleWears } from "@/lib/sample";
import { costPerWear, forgotten, summary, usageMap } from "@/lib/stats";
import { defaultExtras, packingIds, planTrip, type DayInput } from "@/lib/trips";
import { coreKey } from "@/lib/engine";
import { piece, wardrobe, worn } from "./helpers";

const byId = new Map(wardrobe.map((i) => [i.id, i]));
const trip = (n: number, over: Partial<DayInput> = {}): DayInput[] =>
  dateRange("2026-06-01", addDays("2026-06-01", n - 1)).map((date) => ({ date, occasion: "casual", high: 20, low: 13, rain: false, ...over }));

describe("trips", () => {
  it("dresses every day without repeating an outfit", () => {
    const days = planTrip(wardrobe, trip(6), true);
    const keys = days.map((d) => coreKey(d.itemIds.map((i) => byId.get(i)!)));
    expect(keys.every(Boolean)).toBe(true);
    expect(new Set(keys).size).toBe(6);
  });
  it("packs less when asked to pack light", () => {
    const light = packingIds(planTrip(wardrobe, trip(7), true)).length;
    const full = packingIds(planTrip(wardrobe, trip(7), false)).length;
    expect(light).toBeLessThan(full);
    expect(light).toBeLessThanOrEqual(12);
  });
  it("keeps chosen days and plans the rest around them", () => {
    const keep = [piece("White tee").id, piece("Blue jeans").id];
    const days = planTrip(wardrobe, trip(4).map((d, i) => (i === 1 ? { ...d, keep } : d)), true);
    expect(days[1].itemIds).toEqual(keep);
    expect(days).toHaveLength(4);
    expect(days[0]).not.toHaveProperty("keep");
  });
  it("can avoid the outfit being replaced", () => {
    const [first] = planTrip(wardrobe, trip(1), true);
    const key = coreKey(first.itemIds.map((i) => byId.get(i)!));
    const [second] = planTrip(wardrobe, trip(1), true, 0, [key]);
    expect(coreKey(second.itemIds.map((i) => byId.get(i)!))).not.toBe(key);
  });
  it("still fills a long trip from a tiny wardrobe, and survives an empty one", () => {
    const tiny = [piece("White tee"), piece("Blue jeans"), piece("White sneakers")];
    expect(planTrip(tiny, trip(10), true).every((d) => d.itemIds.length === 3)).toBe(true);
    expect(planTrip([], trip(2), true).every((d) => d.itemIds.length === 0)).toBe(true);
  });
  it("uses clothes that are in the wash today", () => {
    const items = wardrobe.map((i) => ({ ...i, inWash: true }));
    expect(planTrip(items, trip(2), true).every((d) => d.itemIds.length)).toBe(true);
  });
  it("adds weather extras to the list", () => {
    expect(defaultExtras(demoDays).map((e) => e.label)).toContain("Umbrella");
    expect(defaultExtras(trip(3, { high: 32 })).map((e) => e.label)).toContain("Sunscreen");
  });
});

describe("stats", () => {
  const tee = piece("White tee");
  const jeans = piece("Blue jeans");
  it("counts two outfits on one day as one wear, and ignores plans", () => {
    const entries = [worn("2026-03-01", tee, jeans), { ...worn("2026-03-01", tee), id: "b" }, { ...worn("2026-03-02", tee), worn: false }];
    expect(usageMap(entries).get(tee.id)).toMatchObject({ count: 1, last: "2026-03-01" });
    expect(costPerWear(tee, { count: 0, last: null, dates: [] })).toBe(tee.cost);
    expect(costPerWear(tee, { count: 3, last: null, dates: [] })).toBe(tee.cost! / 3);
  });
  it("finds pieces left unworn", () => {
    const list = forgotten([tee, { ...jeans, createdOn: "2026-03-01" }], [worn("2026-01-15", tee)], "2026-03-05");
    expect(list.map((x) => [x.item.id, x.idle])).toEqual([[tee.id, 49]]);
  });
  it("sums a period", () => {
    const s = summary([tee, jeans], [worn("2026-03-01", tee), worn("2025-01-01", jeans)], "2026-03-05", 30);
    expect(s).toMatchObject({ pieces: 2, used: 1, share: 0.5, daysLogged: 1 });
  });
});

describe("colour and dates", () => {
  it("names common colours", () => {
    const cases = { "#000000": "Black", "#ffffff": "White", "#808080": "Grey", "#e3d5bd": "Beige", "#6b4630": "Brown", "#1f2a44": "Navy", "#4a6c94": "Blue", "#2f7d4b": "Green", "#f2c84b": "Yellow", "#e8793a": "Orange", "#c5322d": "Red", "#f0a9bd": "Pink", "#7a5ba6": "Purple" };
    for (const [hex, name] of Object.entries(cases)) expect(colorFamily(hex), hex).toBe(name);
  });
  it("prefers neutrals over clashes", () => {
    const h = (a: string, b: string) => harmony(toTone(a), toTone(b));
    expect(h("#ffffff", "#1f2a44")).toBeGreaterThan(0.85);
    expect(h("#ff2020", "#22cc44")).toBeLessThan(0.45);
  });
  it("handles month ends, leap days and clock changes", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-03-01", "2026-11-01")).toBe(245);
    expect(weekStart("2026-03-01")).toBe("2026-02-23");
    expect(isISODate("2026-02-30")).toBe(false);
  });
});

describe("photos", () => {
  const shot = (bg: number[], fg: number[]): Pixels => {
    const [width, height] = [60, 60];
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const x = i % width;
      const y = (i / width) | 0;
      const inside = x >= 15 && x < 45 && y >= 10 && y < 50;
      const hole = x >= 28 && x < 32 && y >= 28 && y < 32;
      data.set([...(inside && !hole ? fg : bg), 255], i * 4);
    }
    return { data, width, height };
  };
  it("cuts out a garment, keeps light details inside it, and reads its colour", () => {
    const cut = cutOut(shot([240, 238, 235], [180, 40, 50]))!;
    expect(cut.data[3]).toBe(0);
    expect(cut.data[(30 * 60 + 30) * 4 + 3]).toBe(255);
    expect(bounds(cut)).toEqual({ x: 15, y: 10, w: 30, h: 40 });
    expect(mainColor(cut)).toBe("#b42832");
  });
  it("leaves the photo alone when garment and background look the same", () => {
    expect(cutOut(shot([240, 240, 240], [244, 244, 244]))).toBeNull();
  });
});

it("ships a valid sample wardrobe", () => {
  for (const i of sampleItems) expect(itemInput.safeParse(i).success, i.name).toBe(true);
  for (const w of sampleWears) expect(w.pieces.every((p) => sampleItems[p])).toBe(true);
});
