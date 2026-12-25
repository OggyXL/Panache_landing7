import { typeDef, type GarmentType, type Occasion, type Pattern } from "./catalog";
import type { ItemInput } from "./schemas";

type Row = [name: string, type: GarmentType, color: string, pattern?: Pattern, extra?: Partial<ItemInput>];
const rows: Row[] = [
  ["White tee", "tshirt", "#ffffff"],
  ["Striped long-sleeve", "sweater", "#e9e4d8", "stripes", { warmth: 2 }],
  ["Sky Oxford shirt", "shirt", "#a9c8e8"],
  ["Rust knit", "sweater", "#b4532c"],
  ["Black silk blouse", "blouse", "#1f1d22"],
  ["Block-print kurta", "kurta", "#d9862f", "floral"],
  ["Blue jeans", "jeans", "#456a96"],
  ["Charcoal trousers", "trousers", "#44464d"],
  ["Sand chinos", "chinos", "#cdb48b"],
  ["Plum midi skirt", "skirt", "#6d2340"],
  ["Dotted day dress", "dress", "#24365e", "dots"],
  ["Emerald saree", "saree", "#14705a"],
  ["Camel coat", "coat", "#b98a55"],
  ["Navy blazer", "blazer", "#222d49"],
  ["Yellow rain jacket", "raincoat", "#efb92e"],
  ["White sneakers", "sneakers", "#f4f2ee"],
  ["Brown loafers", "loafers", "#6e4527"],
  ["Black ankle boots", "boots", "#232226"],
  ["Gold sandals", "sandals", "#c99f52"],
  ["Canvas tote", "tote", "#e2d3b4"],
  ["Oxblood handbag", "handbag", "#6b1428"],
  ["Checked scarf", "scarf", "#a8433c", "checks"],
  ["Leather watch", "watch", "#7b5233"],
  ["Tortoise sunglasses", "sunglasses", "#5b3a22"],
];
const costs = [900, 1800, 1600, 2400, 2600, 1500, 3200, 2800, 2200, 1900, 3400, 6200, 7800, 5600, 3000, 4200, 4800, 5200, 1700, 700, 4400, 1100, 3900, 1300];

/** A believable 24-piece wardrobe for trying the app out. */
export const sampleItems: ItemInput[] = rows.map(([name, type, color, pattern = "solid", extra], i) => {
  const d = typeDef(type);
  return {
    name,
    type,
    category: d.category,
    color,
    pattern,
    occasions: [...d.occasions] as Occasion[],
    warmth: d.warmth,
    rainproof: !!d.rainproof,
    brand: "",
    size: "",
    cost: costs[i],
    boughtOn: null,
    notes: "",
    tags: [],
    favourite: false,
    inWash: false,
    archived: false,
    photoId: null,
    ...extra,
  };
});

/** Days ago and the sample pieces worn, by index above. */
export const sampleWears: { ago: number; occasion: Occasion; pieces: number[] }[] = [
  { ago: 1, occasion: "casual", pieces: [0, 6, 15, 19] },
  { ago: 2, occasion: "work", pieces: [2, 7, 16, 20] },
  { ago: 4, occasion: "casual", pieces: [0, 6, 15] },
  { ago: 6, occasion: "work", pieces: [2, 7, 16, 13] },
  { ago: 9, occasion: "casual", pieces: [1, 6, 15, 19] },
  { ago: 12, occasion: "work", pieces: [2, 8, 16] },
  { ago: 16, occasion: "evening", pieces: [4, 9, 17, 20] },
  { ago: 20, occasion: "casual", pieces: [0, 8, 15, 23] },
  { ago: 41, occasion: "work", pieces: [3, 7, 17, 12] },
  { ago: 48, occasion: "festive", pieces: [11, 18, 20] },
];
