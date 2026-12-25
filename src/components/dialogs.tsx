"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, type Occasion } from "@/lib/catalog";
import { addDays, formatDate } from "@/lib/dates";
import { pairFit, wearable } from "@/lib/engine";
import type { Item } from "@/lib/types";
import { useDayActions } from "./actions";
import { ItemImage, PieceGrid } from "./pieces";
import { usePieces, useStore } from "./store";
import { Button, Chip, Field, inputClass, Modal, OccasionPicker } from "./ui";

/** Offers other pieces of the same kind, best match with the rest of the outfit first. */
export function SwapDialog({ item, look, onPick, onRemove, onClose }: { item: Item; look: Item[]; onPick: (i: Item) => void; onRemove?: () => void; onClose: () => void }) {
  const { items } = useStore();
  const rest = look.filter((i) => i.id !== item.id);
  const inLook = new Set(look.map((i) => i.id));
  const score = (i: Item) => (rest.length ? Math.min(...rest.map((r) => pairFit(i, r))) : 1);
  const options = wearable(items)
    .filter((i) => i.category === item.category && !inLook.has(i.id))
    .sort((a, b) => score(b) - score(a));
  return (
    <Modal title={`Swap ${item.name}`} onClose={onClose} wide>
      {options.length ? (
        <>
          <p className="mb-4 text-mute">Best colour matches come first.</p>
          <PieceGrid
            items={options}
            selected={new Set()}
            onToggle={(i) => {
              onPick(i);
              onClose();
            }}
          />
        </>
      ) : (
        <p className="text-mute">You have nothing else clean of this kind.</p>
      )}
      {onRemove && (
        <Button
          look="plain"
          className="mt-5"
          onClick={() => {
            onRemove();
            onClose();
          }}
        >
          Leave it out
        </Button>
      )}
    </Modal>
  );
}

/** Picks a date for an outfit: today or earlier is logged, later is planned. */
export function DateDialog({ itemIds, occasion, outfitId, onClose }: { itemIds: string[]; occasion: Occasion; outfitId?: string | null; onClose: () => void }) {
  const { today } = useStore();
  const { wear, plan } = useDayActions();
  const [date, setDate] = useState(addDays(today, 1));
  const [busy, setBusy] = useState(false);
  const past = date <= today;
  return (
    <Modal title="Put it on the calendar" onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2">
        {[1, 2, 3, 4].map((n) => (
          <Chip key={n} on={date === addDays(today, n)} onClick={() => setDate(addDays(today, n))}>
            {n === 1 ? "Tomorrow" : formatDate(addDays(today, n), { weekday: "long" })}
          </Chip>
        ))}
      </div>
      <Field label="Date" hint={past ? "This day is not in the future, so it will be logged as worn." : undefined}>
        {(p) => <input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />}
      </Field>
      <div className="mt-6 flex justify-end">
        <Button
          busy={busy}
          disabled={!date}
          onClick={async () => {
            setBusy(true);
            const done = await (past ? wear : plan)({ itemIds, occasion, outfitId, date });
            if (done) onClose();
            else setBusy(false);
          }}
        >
          {past ? "Log as worn" : "Plan it"}
        </Button>
      </div>
    </Modal>
  );
}

export function SaveOutfitDialog({ look, occasion, onClose, onSaved }: { look: Item[]; occasion: Occasion; onClose: () => void; onSaved?: (id: string) => void }) {
  const { create, attempt, toast } = useStore();
  const [name, setName] = useState(() => suggestName(look));
  const [kind, setKind] = useState(occasion);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Save this outfit" onClose={onClose}>
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const done = await attempt(async () => {
            const row = await create("outfits", { name, itemIds: look.map((i) => i.id), occasion: kind, notes: "", favourite: false });
            toast(`Saved “${row.name}”`);
            onSaved?.(row.id);
          });
          if (done) onClose();
          else setBusy(false);
        }}
      >
        <Field label="Name">{(p) => <input {...p} value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} className={inputClass} />}</Field>
        <OccasionPicker value={kind} onChange={setKind} />
        <Button type="submit" busy={busy} disabled={!name.trim()} className="justify-self-end">
          Save outfit
        </Button>
      </form>
    </Modal>
  );
}
export const suggestName = (look: Item[]) => {
  const core = look.filter((i) => ["top", "onepiece", "bottom"].includes(i.category)).slice(0, 2);
  return (core.length ? core : look.slice(0, 2)).map((i) => i.name).join(" + ").slice(0, 80);
};

/** Chooses the pieces of one outfit, by category. */
export function PieceDialog({ title, initial, action, onSave, onClose }: { title: string; initial: string[]; action: string; onSave: (ids: string[]) => void; onClose: () => void }) {
  const { items } = useStore();
  const pieces = usePieces();
  const [ids, setIds] = useState(initial);
  const [cat, setCat] = useState<string>("all");
  const live = useMemo(() => items.filter((i) => !i.archived || initial.includes(i.id)), [items, initial]);
  const chosen = pieces(ids);
  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="scroll-row mb-4">
        <Chip on={cat === "all"} onClick={() => setCat("all")}>
          All
        </Chip>
        {CATEGORIES.filter((c) => live.some((i) => i.category === c.id)).map((c) => (
          <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>
      <PieceGrid
        items={live.filter((i) => cat === "all" || i.category === cat)}
        selected={new Set(ids)}
        onToggle={(i) => setIds((v) => (v.includes(i.id) ? v.filter((x) => x !== i.id) : [...v, i.id].slice(0, 20)))}
      />
      <div className="sticky -bottom-5 -mx-5 mt-5 -mb-5 flex items-center justify-between gap-3 border-t border-line bg-white px-5 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
        <div className="flex min-w-0 gap-1 overflow-hidden" aria-label={`${chosen.length} pieces chosen`}>
          {chosen.map((i) => (
            <span key={i.id} className="isolate size-11 shrink-0 rounded-lg bg-sky-soft p-1">
              <ItemImage item={i} className="size-full" />
            </span>
          ))}
          {!chosen.length && <span className="text-mute">Nothing chosen yet</span>}
        </div>
        <Button
          disabled={!chosen.length}
          className="shrink-0"
          onClick={() => {
            onSave(chosen.map((i) => i.id));
            onClose();
          }}
        >
          {action}
        </Button>
      </div>
    </Modal>
  );
}
