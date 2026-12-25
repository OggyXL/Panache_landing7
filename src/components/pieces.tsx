"use client";

import { Heart, WashingMachine } from "lucide-react";
import Link from "next/link";
import type { Item } from "@/lib/types";
import { Garment } from "./garment";
import { cx } from "./ui";

type Pic = Pick<Item, "type" | "color" | "pattern" | "photoId" | "name">;

export function ItemImage({ item, className, alt = "" }: { item: Pic; className?: string; alt?: string }) {
  if (!item.photoId) return <Garment type={item.type} color={item.color} pattern={item.pattern} className={className} />;
  return <img src={`/api/photos/${item.photoId}`} alt={alt} loading="lazy" decoding="async" className={cx("object-contain mix-blend-multiply", className)} />;
}

type Box = [x: number, y: number, size: number];
/** Where each kind of piece lies, in percent of a 4:5 board. Sizes are widths. */
function layout(items: Pick<Item, "category">[]): Box[] {
  const has = (c: Item["category"]) => items.some((i) => i.category === c);
  const outer = has("outer");
  const one = has("onepiece");
  const spots: Record<Item["category"], Box> = one
    ? {
        outer: [44, 2, 54],
        onepiece: outer ? [0, 6, 66] : [14, 2, 72],
        top: [46, 4, 50],
        bottom: [44, 44, 52],
        shoes: [60, 74, 36],
        bag: [4, 68, 34],
        accessory: outer ? [68, 50, 26] : [74, 48, 24],
      }
    : outer
      ? {
          outer: [44, 1, 56],
          top: [1, 3, 54],
          onepiece: [1, 3, 54],
          bottom: [24, 41, 58],
          shoes: [1, 74, 34],
          bag: [71, 56, 28],
          accessory: [4, 50, 22],
        }
      : {
          outer: [44, 1, 56],
          top: [3, 2, 62],
          onepiece: [3, 2, 62],
          bottom: [34, 40, 64],
          shoes: [2, 72, 38],
          bag: [67, 4, 31],
          accessory: [8, 51, 24],
        };
  const seen = new Map<string, number>();
  return items.map((i) => {
    const n = seen.get(i.category) ?? 0;
    seen.set(i.category, n + 1);
    const [x, y, s] = spots[i.category];
    if (!n) return [x, y, s];
    const step = i.category === "accessory" ? 15 : 11;
    return [Math.max(0, Math.min(100 - s * 0.85, x + n * step * (x > 50 ? -1 : 1))), Math.min(84, y + n * 7), s * 0.85];
  });
}
const DEPTH: Record<Item["category"], number> = { outer: 1, bottom: 2, onepiece: 2, top: 3, bag: 4, shoes: 4, accessory: 5 };

/** An outfit laid out flat, the way you would on a bed. */
export function FlatLay({ items, className, tone = "bg-sky" }: { items: Item[]; className?: string; tone?: string }) {
  const boxes = layout(items);
  return (
    <div
      role="img"
      aria-label={items.length ? items.map((i) => i.name).join(", ") : "Empty outfit"}
      className={cx("relative isolate aspect-[4/5] overflow-hidden", tone, className)}
    >
      {items.map((item, i) => {
        const [x, y, s] = boxes[i];
        return (
          <div key={item.id} className="absolute aspect-square" style={{ left: `${x}%`, top: `${y}%`, width: `${s}%`, zIndex: DEPTH[item.category] }}>
            <ItemImage item={item} className="size-full" />
          </div>
        );
      })}
    </div>
  );
}

export function ItemTile({ item, note, href }: { item: Item; note?: string; href?: string }) {
  return (
    <Link href={href ?? `/wardrobe/${item.id}`} className="group block min-w-0">
      <div className={cx("relative isolate aspect-square overflow-hidden rounded-2xl bg-sky-soft p-[9%] transition-colors group-hover:bg-sky", item.archived && "opacity-60")}>
        <ItemImage item={item} className="size-full" />
        {item.favourite && <Heart aria-label="Favourite" className="absolute top-2.5 right-2.5 size-5 fill-wine text-wine" />}
        {item.inWash && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[13px] font-semibold">
            <WashingMachine className="size-4" aria-hidden />
            In wash
          </span>
        )}
      </div>
      <p className="mt-2 truncate text-[15px] font-semibold">{item.name}</p>
      {note && <p className="truncate text-sm text-mute">{note}</p>}
    </Link>
  );
}

/** Selectable grid of pieces. */
export function PieceGrid({ items, selected, onToggle }: { items: Item[]; selected: Set<string>; onToggle: (i: Item) => void }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2.5">
      {items.map((i) => {
        const on = selected.has(i.id);
        return (
          <button
            key={i.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(i)}
            className={cx("min-w-0 rounded-2xl p-1.5 text-left", on ? "bg-sky ring-2 ring-wine" : "bg-sky-soft hover:bg-sky")}
          >
            <span className="isolate block aspect-square p-1.5">
              <ItemImage item={i} className="size-full" />
            </span>
            <span className="block truncate px-1 pb-0.5 text-[13px] font-medium">{i.name}</span>
          </button>
        );
      })}
    </div>
  );
}
