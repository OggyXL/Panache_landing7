"use client";

import { CalendarPlus, Check, Copy, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CATEGORIES, type Category, type Occasion } from "@/lib/catalog";
import { CLASH, pairFit, suggestOrRelax } from "@/lib/engine";
import type { Item } from "@/lib/types";
import { useDayActions } from "./actions";
import { DateDialog, suggestName } from "./dialogs";
import { FlatLay, PieceGrid } from "./pieces";
import { usePieces, useStore } from "./store";
import { Button, Chip, Confirm, Empty, Field, inputClass, LinkButton, OccasionPicker, PageHead } from "./ui";

export function OutfitEditor({ outfitId, initialIds = [], initialOccasion }: { outfitId?: string; initialIds?: string[]; initialOccasion?: Occasion }) {
  const { items, outfits, entries, today, create, update, remove, attempt, toast } = useStore();
  const pieces = usePieces();
  const { wear } = useDayActions();
  const router = useRouter();
  const saved = outfits.find((o) => o.id === outfitId);
  const [ids, setIds] = useState(saved?.itemIds ?? initialIds);
  const [occasion, setOccasion] = useState<Occasion>(saved?.occasion ?? initialOccasion ?? "casual");
  const [name, setName] = useState<string | null>(saved?.name ?? null);
  const [notes, setNotes] = useState(saved?.notes ?? "");
  const [cat, setCat] = useState<Category>("top");
  const [round, setRound] = useState(1);
  const [dialog, setDialog] = useState<"date" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);

  const look = pieces(ids);
  const clash = useMemo(() => {
    for (let i = 0; i < look.length; i++) for (let j = i + 1; j < look.length; j++) if (pairFit(look[i], look[j]) < CLASH) return [look[i], look[j]] as [Item, Item];
    return null;
  }, [look]);

  if (gone) return null;
  if (outfitId && !saved)
    return (
      <Empty title="This outfit isn't here" text="It may have been deleted.">
        <LinkButton href="/outfits">Back to outfits</LinkButton>
      </Empty>
    );
  const dirty = !saved || JSON.stringify([saved.itemIds, saved.occasion, saved.name, saved.notes]) !== JSON.stringify([ids, occasion, name, notes]);
  const title = name ?? suggestName(look);
  const wash = look.filter((i) => i.inWash);

  const has = (c: Category) => look.some((i) => i.category === c);
  const full = (has("onepiece") || (has("top") && has("bottom"))) && (has("shoes") || !items.some((i) => i.category === "shoes" && !i.archived && !i.inWash));
  function complete() {
    // A full outfit starts over; a partial one keeps what was chosen.
    const include = full ? [] : look.map((i) => i.id);
    const { looks } = suggestOrRelax({ items, entries, today, occasion, include, seed: round }, 3);
    setRound((r) => r + 1);
    const next = looks[round % Math.max(1, looks.length)];
    if (next) setIds(next.items.map((i) => i.id));
    else toast("Nothing in your wardrobe completes this one", { bad: true });
  }

  async function save() {
    setBusy(true);
    await attempt(async () => {
      const data = { name: title, itemIds: look.map((i) => i.id), occasion, notes };
      if (saved) {
        await update("outfits", saved.id, data);
        setIds(data.itemIds);
        toast("Outfit saved");
      } else {
        const row = await create("outfits", { ...data, favourite: false });
        toast(`Saved “${row.name}”`);
        router.replace(`/outfits/${row.id}`);
      }
    });
    setBusy(false);
  }

  return (
    <>
      <PageHead title={saved ? saved.name : "Build an outfit"} sub={saved ? undefined : "Pick pieces from your wardrobe, or choose one and let WearWise finish it."} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          <FlatLay items={look} className="mx-auto max-w-[460px] rounded-3xl" />
          {!look.length && <p className="mt-3 text-center text-mute">Your outfit appears here.</p>}
          {clash && (
            <p className="mx-auto mt-3 max-w-[460px] rounded-xl bg-sky-soft px-4 py-3 text-[15px]">
              {clash[0].name} and {clash[1].name} compete for attention. If you like it, wear it.
            </p>
          )}
          {!!wash.length && <p className="mx-auto mt-3 max-w-[460px] rounded-xl bg-sky-soft px-4 py-3 text-[15px]">In the wash: {wash.map((i) => i.name).join(", ")}.</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button look="accent" onClick={complete}>
              <Sparkles />
              {!look.length ? "Surprise me" : full ? "Try a different one" : "Finish it for me"}
            </Button>
            {!!look.length && (
              <Button look="quiet" onClick={() => setIds([])}>
                Clear
              </Button>
            )}
          </div>
        </div>
        <div className="min-w-0">
          <div className="scroll-row mb-4" role="group" aria-label="Category">
            {CATEGORIES.map((c) => (
              <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>
                {c.label}
              </Chip>
            ))}
          </div>
          <div className="max-h-[380px] overflow-y-auto p-1" tabIndex={0} role="group" aria-label="Pieces to choose from">
            {items.some((i) => i.category === cat && !i.archived) ? (
              <PieceGrid
                items={items.filter((i) => i.category === cat && (!i.archived || ids.includes(i.id)))}
                selected={new Set(ids)}
                onToggle={(i) => setIds((v) => (v.includes(i.id) ? v.filter((x) => x !== i.id) : [...v, i.id].slice(0, 20)))}
              />
            ) : (
              <p className="rounded-2xl bg-sky-soft p-6 text-mute">You haven&apos;t added any of these yet.</p>
            )}
          </div>
          <div className="mt-6 grid gap-5 border-t border-line pt-6">
            <Field label="Name">{(p) => <input {...p} value={title} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputClass} />}</Field>
            <OccasionPicker value={occasion} onChange={setOccasion} />
            <Field label="Notes">{(p) => <textarea {...p} rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />}</Field>
            <div className="flex flex-wrap gap-2">
              <Button busy={busy} disabled={!look.length || !title.trim() || !dirty} onClick={save}>
                {saved ? (dirty || busy ? "Save changes" : "Saved") : "Save outfit"}
              </Button>
              <Button look="plain" disabled={!look.length} onClick={() => wear({ itemIds: look.map((i) => i.id), occasion, outfitId: dirty ? null : saved?.id })}>
                <Check />
                Wear today
              </Button>
              <Button look="plain" disabled={!look.length} onClick={() => setDialog("date")}>
                <CalendarPlus />
                Another day
              </Button>
              {saved && (
                <>
                  <LinkButton look="quiet" href={`/outfits/new?items=${ids.join(",")}&occasion=${occasion}`}>
                    <Copy />
                    Make a copy
                  </LinkButton>
                  <Button look="quiet" onClick={() => setDialog("delete")}>
                    <Trash2 />
                    Delete
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      {dialog === "date" && <DateDialog itemIds={look.map((i) => i.id)} occasion={occasion} outfitId={dirty ? null : saved?.id} onClose={() => setDialog(null)} />}
      {dialog === "delete" && saved && (
        <Confirm
          title={`Delete “${saved.name}”?`}
          text="The clothes stay in your wardrobe, and days you wore it stay in your log."
          action="Delete outfit"
          onClose={() => setDialog(null)}
          onYes={() =>
            attempt(async () => {
              await remove("outfits", saved.id);
              setGone(true);
              toast("Outfit deleted");
              router.replace("/outfits");
            })
          }
        />
      )}
    </>
  );
}
