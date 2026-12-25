export const CATEGORIES = [
  { id: "top", label: "Tops" },
  { id: "bottom", label: "Bottoms" },
  { id: "onepiece", label: "Dresses & one-pieces" },
  { id: "outer", label: "Layers & coats" },
  { id: "shoes", label: "Shoes" },
  { id: "bag", label: "Bags" },
  { id: "accessory", label: "Accessories" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [Category, ...Category[]];

export const OCCASIONS = [
  { id: "casual", label: "Casual" },
  { id: "work", label: "Work" },
  { id: "evening", label: "Evening" },
  { id: "festive", label: "Festive & formal" },
  { id: "sport", label: "Sport" },
] as const;
export type Occasion = (typeof OCCASIONS)[number]["id"];
export const OCCASION_IDS = OCCASIONS.map((o) => o.id) as [Occasion, ...Occasion[]];

export const PATTERNS = ["solid", "stripes", "checks", "dots", "floral", "print"] as const;
export type Pattern = (typeof PATTERNS)[number];

export const WARMTH = ["", "Light", "Medium", "Warm"] as const;

type TypeDef = { label: string; category: Category; warmth: 1 | 2 | 3; occasions: Occasion[]; rainproof?: boolean };
const t = (label: string, category: Category, warmth: 1 | 2 | 3, occasions: Occasion[], rainproof = false): TypeDef => ({
  label,
  category,
  warmth,
  occasions,
  rainproof,
});

/** Garment types, with the defaults a new piece of that type starts from. */
export const TYPES = {
  tshirt: t("T-shirt", "top", 1, ["casual"]),
  shirt: t("Shirt", "top", 1, ["casual", "work", "evening"]),
  blouse: t("Blouse", "top", 1, ["work", "evening"]),
  tank: t("Tank top", "top", 1, ["casual", "sport"]),
  polo: t("Polo", "top", 1, ["casual", "work"]),
  sweater: t("Sweater", "top", 3, ["casual", "work"]),
  hoodie: t("Hoodie", "top", 3, ["casual", "sport"]),
  kurta: t("Kurta", "top", 1, ["casual", "work", "festive"]),
  jeans: t("Jeans", "bottom", 2, ["casual"]),
  trousers: t("Trousers", "bottom", 2, ["work", "evening", "festive"]),
  chinos: t("Chinos", "bottom", 2, ["casual", "work"]),
  leggings: t("Leggings", "bottom", 1, ["casual", "sport"]),
  shorts: t("Shorts", "bottom", 1, ["casual", "sport"]),
  skirt: t("Skirt", "bottom", 1, ["casual", "work", "evening"]),
  dress: t("Dress", "onepiece", 1, ["casual", "work", "evening"]),
  gown: t("Gown", "onepiece", 1, ["evening", "festive"]),
  jumpsuit: t("Jumpsuit", "onepiece", 2, ["casual", "evening"]),
  saree: t("Saree", "onepiece", 1, ["work", "festive"]),
  blazer: t("Blazer", "outer", 2, ["work", "evening", "festive"]),
  cardigan: t("Cardigan", "outer", 2, ["casual", "work"]),
  jacket: t("Jacket", "outer", 2, ["casual", "evening"]),
  coat: t("Coat", "outer", 3, ["casual", "work", "evening", "festive"]),
  raincoat: t("Rain jacket", "outer", 1, ["casual", "work", "sport"], true),
  sneakers: t("Sneakers", "shoes", 2, ["casual", "sport"]),
  loafers: t("Loafers", "shoes", 2, ["casual", "work", "evening", "festive"]),
  heels: t("Heels", "shoes", 1, ["work", "evening", "festive"]),
  flats: t("Flats", "shoes", 1, ["casual", "work", "evening"]),
  sandals: t("Sandals", "shoes", 1, ["casual", "festive"]),
  boots: t("Boots", "shoes", 3, ["casual", "work", "evening"], true),
  tote: t("Tote", "bag", 1, ["casual", "work"]),
  handbag: t("Handbag", "bag", 1, ["work", "evening", "festive"]),
  backpack: t("Backpack", "bag", 1, ["casual", "sport"]),
  scarf: t("Scarf", "accessory", 3, ["casual", "work", "evening"]),
  hat: t("Hat", "accessory", 1, ["casual", "sport"]),
  belt: t("Belt", "accessory", 1, ["casual", "work", "evening", "festive"]),
  watch: t("Watch", "accessory", 1, ["casual", "work", "evening", "festive"]),
  jewellery: t("Jewellery", "accessory", 1, ["work", "evening", "festive"]),
  sunglasses: t("Sunglasses", "accessory", 1, ["casual"]),
} satisfies Record<string, TypeDef>;
export type GarmentType = keyof typeof TYPES;
export const TYPE_IDS = Object.keys(TYPES) as [GarmentType, ...GarmentType[]];
export const typesIn = (c: Category) => TYPE_IDS.filter((id) => TYPES[id].category === c);
export const typeDef = (id: GarmentType): TypeDef => TYPES[id];
export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.id === c)!.label;
export const occasionLabel = (o: Occasion) => OCCASIONS.find((x) => x.id === o)!.label;
