import { describe, expect, it } from "vitest";
import { OCCASION_IDS } from "@/lib/catalog";
import { addDays } from "@/lib/dates";
import { coreKey, countOutfits, dayTemp, lookKey, missingForOutfits, suggest, suggestOrRelax, warmthNeed, warmthOf } from "@/lib/engine";
import { make, piece, wardrobe, worn } from "./helpers";

const today = "2026-03-10";
const base = { items: wardrobe, entries: [], today, occasion: "casual" as const };

describe("suggest", () => {
  it("gives complete, distinct outfits for every occasion that has clothes", () => {
    for (const occasion of OCCASION_IDS.filter((o) => o !== "sport")) {
      const looks = suggest({ ...base, occasion }, 3);
      expect(looks.length, occasion).toBeGreaterThan(0);
      expect(new Set(looks.map((l) => coreKey(l.items))).size).toBe(looks.length);
      for (const { items } of looks) {
        const cats = items.map((i) => i.category);
        expect(cats.includes("onepiece") || (cats.includes("top") && cats.includes("bottom"))).toBe(true);
        expect(cats).toContain("shoes");
        expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
        expect(items.every((i) => i.occasions.includes(occasion))).toBe(true);
      }
    }
  });
  it("never offers clothes that are in the wash or archived", () => {
    const items = wardrobe.map((i) => (i.name === "Blue jeans" ? { ...i, inWash: true } : i.name === "White tee" ? { ...i, archived: true } : i));
    const names = suggest({ ...base, items }, 12).flatMap((l) => l.items.map((i) => i.name));
    expect(names).not.toContain("Blue jeans");
    expect(names).not.toContain("White tee");
  });
  it("dresses for the temperature", () => {
    const cold = { high: 3, low: -3, rain: false };
    const hot = { high: 35, low: 27, rain: false };
    for (const l of suggest({ ...base, weather: cold }, 3)) expect(l.items.some((i) => i.category === "outer")).toBe(true);
    for (const l of suggest({ ...base, weather: hot }, 3)) expect(l.items.some((i) => i.category === "outer" || i.name === "Rust knit" || i.type === "scarf")).toBe(false);
    const w = (x: typeof cold) => suggest({ ...base, weather: x }, 1)[0].items;
    expect(Math.abs(warmthOf(w(cold)) - warmthNeed(dayTemp(cold)))).toBeLessThan(3.5);
  });
  it("brings the rain jacket and leaves sandals at home when it rains", () => {
    for (const l of suggest({ ...base, weather: { high: 18, low: 12, rain: true } }, 3)) {
      expect(l.items.some((i) => i.name === "Yellow rain jacket")).toBe(true);
      expect(l.items.some((i) => i.type === "sandals")).toBe(false);
    }
  });
  it("doesn't put boots or a blazer with a saree when there is another choice", () => {
    for (const occasion of ["work", "festive"] as const)
      for (const l of suggest({ ...base, occasion, include: [piece("Emerald saree").id], weather: { high: 20, low: 13, rain: false } }, 3)) {
        const types = l.items.map((i) => i.type);
        expect(types).not.toContain("boots");
        if (occasion === "work") expect(types).not.toContain("blazer");
      }
  });
  it("rests what was worn yesterday", () => {
    const entries = [worn(addDays(today, -1), piece("White tee"), piece("Blue jeans"), piece("White sneakers"))];
    expect(suggest({ ...base, entries }, 2).flatMap((l) => l.items.map((i) => i.name))).not.toContain("White tee");
  });
  it("builds around chosen pieces, or gives nothing if they can't work", () => {
    const id = piece("Plum midi skirt").id;
    const looks = suggest({ ...base, include: [id] }, 5);
    expect(looks.length).toBeGreaterThan(1);
    for (const l of looks) expect(l.items.map((i) => i.id)).toContain(id);
    const pair = [piece("White tee").id, piece("Striped long-sleeve").id];
    for (const l of suggest({ ...base, include: pair }, 2)) expect(l.items.map((i) => i.id)).toEqual(expect.arrayContaining(pair));
    expect(suggest({ ...base, include: [piece("Dotted day dress").id, piece("Blue jeans").id] })).toEqual([]);
    expect(suggest({ ...base, include: ["gone"] })).toEqual([]);
  });
  it("keeps every chosen piece in, whatever kinds they are", () => {
    for (const a of wardrobe)
      for (const b of wardrobe) {
        for (const l of suggest({ ...base, relaxed: true, include: [a.id, b.id] }, 1)) {
          const ids = l.items.map((i) => i.id);
          expect(ids).toContain(a.id);
          expect(ids).toContain(b.id);
          expect(new Set(ids).size).toBe(ids.length);
        }
      }
  });
  it("respects skipped outfits and runs out cleanly", () => {
    const items = [piece("White tee"), piece("Blue jeans"), piece("White sneakers")];
    const [only] = suggest({ ...base, items });
    expect(suggest({ ...base, items })).toHaveLength(1);
    expect(suggest({ ...base, items, skip: new Set([coreKey(only.items)]) })).toEqual([]);
  });
  it("is repeatable for a day and changes with the seed", () => {
    const keys = (seed: number) => suggest({ ...base, seed }, 3).map((l) => lookKey(l.items.map((i) => i.id)));
    expect(keys(1)).toEqual(keys(1));
    expect(new Set([1, 2, 3, 4, 5].map((s) => keys(s).join())).size).toBeGreaterThan(1);
  });
  it("borrows from other occasions only when it has to, and says so", () => {
    const r = suggestOrRelax({ ...base, occasion: "sport" }, 1);
    expect(r.relaxed).toBe(true);
    expect(r.looks[0].reasons[0]).toContain("isn't tagged");
  });
  it("copes with an empty or partial wardrobe", () => {
    expect(suggest({ ...base, items: [] })).toEqual([]);
    expect(missingForOutfits([])).toBe("a top and a bottom, or a dress");
    expect(missingForOutfits([piece("White tee")])).toBe("a bottom");
    expect(missingForOutfits([piece("Dotted day dress")])).toBeNull();
    expect(suggest({ ...base, items: [piece("White tee"), piece("Blue jeans")] })).toHaveLength(1);
  });
  it("stays quick with a very large wardrobe", () => {
    const items = Array.from({ length: 25 }, (_, n) => wardrobe.map((i) => ({ ...i, id: `${i.id}-${n}` }))).flat();
    const t = performance.now();
    expect(suggest({ ...base, items }, 3)).toHaveLength(3);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe("countOutfits", () => {
  it("counts by hand-checkable numbers", () => {
    const tee = piece("White tee");
    const jeans = piece("Blue jeans");
    const shoes = piece("White sneakers");
    expect(countOutfits([tee, jeans, shoes])).toBe(1);
    expect(countOutfits([tee, make({ id: "x", color: "#1c1c1e" }), jeans, shoes])).toBe(2);
    expect(countOutfits([tee, jeans])).toBe(1);
    expect(countOutfits([tee, shoes])).toBe(0);
    expect(countOutfits([{ ...tee, archived: true }, jeans, shoes])).toBe(0);
  });
  it("splits exactly between the tops and one-pieces", () => {
    const sum = wardrobe.filter((i) => i.category === "top" || i.category === "onepiece").reduce((n, i) => n + countOutfits(wardrobe, i.id), 0);
    expect(sum).toBe(countOutfits(wardrobe));
  });
});
