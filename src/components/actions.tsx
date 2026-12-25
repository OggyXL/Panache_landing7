"use client";

import { useCallback } from "react";
import type { Occasion } from "@/lib/catalog";
import { formatDate } from "@/lib/dates";
import type { Entry } from "@/lib/types";
import { useStore } from "./store";

/** Logging and planning outfits, shared by every page that offers it. */
export function useDayActions() {
  const { create, update, remove, attempt, toast, today } = useStore();

  const wear = useCallback(
    (v: { itemIds: string[]; occasion: Occasion; outfitId?: string | null; date?: string; plan?: Entry }) =>
      attempt(async () => {
        const date = v.date ?? today;
        const when = date === today ? "today" : `on ${formatDate(date)}`;
        if (v.plan) {
          const { id, itemIds } = v.plan;
          await update("entries", id, { worn: true, itemIds: v.itemIds });
          toast(`Logged as worn ${when}`, { undo: () => attempt(() => update("entries", id, { worn: false, itemIds })) });
        } else {
          const row = await create("entries", { date, itemIds: v.itemIds, outfitId: v.outfitId ?? null, occasion: v.occasion, worn: true });
          toast(`Logged as worn ${when}`, { undo: () => attempt(() => remove("entries", row.id)) });
        }
      }),
    [attempt, create, remove, toast, today, update],
  );

  const plan = useCallback(
    (v: { itemIds: string[]; occasion: Occasion; outfitId?: string | null; date: string }) =>
      attempt(async () => {
        const row = await create("entries", { ...v, outfitId: v.outfitId ?? null, worn: false });
        toast(`Planned for ${formatDate(v.date)}`, { undo: () => attempt(() => remove("entries", row.id)) });
      }),
    [attempt, create, remove, toast],
  );
  return { wear, plan };
}
