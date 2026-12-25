import { demoItems } from "@/lib/demo";
import type { Entry, Item } from "@/lib/types";

export const wardrobe = demoItems;
export const piece = (name: string) => demoItems.find((i) => i.name === name)!;
export const make = (over: Partial<Item>): Item => ({ ...demoItems[0], ...over });
export const worn = (date: string, ...items: Item[]): Entry => ({ id: date + items[0]?.id, date, itemIds: items.map((i) => i.id), outfitId: null, occasion: "casual", worn: true });
