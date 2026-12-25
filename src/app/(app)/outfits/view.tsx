"use client";

import { Bookmark, Check, Heart, Plus, RefreshCw, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useDayActions } from "@/components/actions";
import { PieceDialog, SaveOutfitDialog } from "@/components/dialogs";
import { FlatLay } from "@/components/pieces";
import { StartPanel } from "@/components/start-panel";
import { usePieces, useStore } from "@/components/store";
import { Button, Chip, cx, Empty, IconButton, LinkButton, OccasionPicker, PageHead } from "@/components/ui";
import { OCCASIONS, occasionLabel, type Occasion } from "@/lib/catalog";
import { ago } from "@/lib/dates";
import { coreKey, countOutfits, missingForOutfits, suggest, type Look } from "@/lib/engine";
import type { Outfit } from "@/lib/types";

export function OutfitsView({ withId, ideas }: { withId: string | null; ideas: boolean }) {
  const { items, outfits } = useStore();
  const [tab, setTab] = useState<"saved" | "ideas">(ideas || !outfits.length ? "ideas" : "saved");
  return (
    <>
      <PageHead title="Outfits" sub="Keep the ones you love, and find combinations you haven't tried.">
        <LinkButton href="/outfits/new">
          <Plus />
          Build an outfit
        </LinkButton>
      </PageHead>
      {!items.length ? (
        <StartPanel />
      ) : (
        <>
          <div className="mb-6 flex gap-2" role="group" aria-label="Show">
            <Chip on={tab === "ideas"} onClick={() => setTab("ideas")}>
              New ideas
            </Chip>
            <Chip on={tab === "saved"} onClick={() => setTab("saved")}>
              Saved <span className="tabular-nums opacity-75">{outfits.length}</span>
            </Chip>
          </div>
          {tab === "saved" ? <Saved onIdeas={() => setTab("ideas")} /> : <Ideas withId={withId} />}
        </>
      )}
    </>
  );
}

function Saved({ onIdeas }: { onIdeas: () => void }) {
  const { outfits, entries, today, update, attempt } = useStore();
  const { wear } = useDayActions();
  const pieces = usePieces();
  const [filter, setFilter] = useState<Occasion | "all" | "fav">("all");
  if (!outfits.length)
    return (
      <Empty title="No saved outfits yet" text="Save one from today's suggestions, from new ideas, or build your own.">
        <Button look="plain" onClick={onIdeas}>
          See new ideas
        </Button>
      </Empty>
    );
  const list = outfits.filter((o) => filter === "all" || (filter === "fav" ? o.favourite : o.occasion === filter));
  /** An outfit counts as worn when its main pieces were worn together, saved or not. */
  const worn = (o: Outfit) => {
    const key = coreKey(pieces(o.itemIds));
    const dates = [...new Set(entries.filter((e) => e.worn && (e.outfitId === o.id || (key && coreKey(pieces(e.itemIds)) === key))).map((e) => e.date))].sort();
    return dates.length ? `Worn ${dates.length}×, ${ago(dates.at(-1)!, today)}` : "Not worn yet";
  };
  return (
    <>
      <div className="scroll-row mb-5" role="group" aria-label="Filter">
        <Chip on={filter === "all"} onClick={() => setFilter("all")}>
          All
        </Chip>
        <Chip on={filter === "fav"} onClick={() => setFilter("fav")}>
          Favourites
        </Chip>
        {OCCASIONS.filter((o) => outfits.some((x) => x.occasion === o.id)).map((o) => (
          <Chip key={o.id} on={filter === o.id} onClick={() => setFilter(o.id)}>
            {o.label}
          </Chip>
        ))}
      </div>
      {!list.length && <p className="rounded-2xl bg-sky-soft p-6 text-mute">No outfits match this filter.</p>}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
        {list.map((o) => {
          const look = pieces(o.itemIds);
          const blocked = look.find((i) => i.inWash || i.archived);
          return (
            <li key={o.id} className="min-w-0">
              <div className="relative">
                <Link href={`/outfits/${o.id}`} aria-label={o.name}>
                  <FlatLay items={look} className="rounded-3xl" />
                </Link>
                <IconButton
                  label={o.favourite ? `Remove ${o.name} from favourites` : `Add ${o.name} to favourites`}
                  aria-pressed={o.favourite}
                  className="absolute top-2 right-2 bg-white/85"
                  onClick={() => attempt(() => update("outfits", o.id, { favourite: !o.favourite }))}
                >
                  <Heart className={cx(o.favourite && "fill-wine text-wine")} />
                </IconButton>
              </div>
              <Link href={`/outfits/${o.id}`} className="mt-2.5 block truncate font-bold">
                {o.name}
              </Link>
              <p className="text-sm text-mute">
                {occasionLabel(o.occasion)}. {blocked ? `${blocked.name} is ${blocked.archived ? "archived" : "in the wash"}` : worn(o)}
              </p>
              <Button look="quiet" className="-ml-3 px-3" onClick={() => wear({ itemIds: o.itemIds, occasion: o.occasion, outfitId: o.id })}>
                <Check />
                Wear today
              </Button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Ideas({ withId }: { withId: string | null }) {
  const { items, entries, outfits, today, itemsById } = useStore();
  const pieces = usePieces();
  const { wear } = useDayActions();
  const [picked, setPicked] = useState<string[]>(withId && itemsById.has(withId) ? [withId] : []);
  const chosen = pieces(picked);
  const [occasion, setOccasion] = useState<Occasion>(chosen[0]?.occasions[0] ?? "casual");
  const [seed, setSeed] = useState(1);
  const [saving, setSaving] = useState<Look | null>(null);
  const [choosing, setChoosing] = useState(false);

  const total = useMemo(() => countOutfits(items, picked.length === 1 ? picked[0] : undefined), [items, picked]);
  const looks = useMemo(() => {
    const byId = new Map(items.map((i) => [i.id, i]));
    const key = (ids: string[]) => coreKey(ids.flatMap((id) => byId.get(id) ?? []));
    // Only combinations that are neither worn nor saved count as new.
    const skip = new Set([...entries.filter((e) => e.worn).map((e) => key(e.itemIds)), ...outfits.map((o) => key(o.itemIds))]);
    return suggest({ items, entries, today, occasion, include: picked, skip, seed, extras: false }, 8);
  }, [items, entries, outfits, today, occasion, picked, seed]);
  const missing = missingForOutfits(items);

  return (
    <>
      <div className="mb-6 grid gap-5 rounded-3xl bg-wine p-5 text-white sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-8 sm:p-7">
        <p>
          <span className="block font-display text-6xl leading-none font-extrabold tabular-nums">{total.toLocaleString("en-GB")}</span>
          <span className="mt-1 block text-[#f3dbe2]">{picked.length === 1 ? `outfits with ${chosen[0]?.name}` : "outfits your clothes can make"}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {chosen.map((i) => (
            <button key={i.id} type="button" onClick={() => setPicked((p) => p.filter((x) => x !== i.id))} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 font-semibold text-ink" aria-label={`Stop styling ${i.name}`}>
              With {i.name}
              <X className="size-4" aria-hidden />
            </button>
          ))}
          <Button look="accent" onClick={() => setChoosing(true)}>
            {chosen.length ? "Change pieces" : "Style a certain piece"}
          </Button>
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <OccasionPicker value={occasion} onChange={setOccasion} />
        <Button look="quiet" onClick={() => setSeed((s) => s + 1)}>
          <RefreshCw />
          Mix again
        </Button>
      </div>
      {looks.length ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
          {looks.map((l) => (
            <li key={coreKey(l.items)} className="min-w-0">
              <Link href={`/outfits/new?items=${l.items.map((i) => i.id).join(",")}&occasion=${occasion}`} aria-label={`Open: ${l.items.map((i) => i.name).join(", ")}`}>
                <FlatLay items={l.items} className="rounded-3xl" />
              </Link>
              <p className="mt-2 line-clamp-2 text-[15px] font-medium">{l.items.map((i) => i.name).join(", ")}</p>
              <div className="-ml-3 flex flex-wrap">
                <Button look="quiet" className="px-3" onClick={() => setSaving(l)}>
                  <Bookmark />
                  Save
                </Button>
                <Button look="quiet" className="px-3" onClick={() => wear({ itemIds: l.items.map((i) => i.id), occasion })}>
                  <Check />
                  Wear today
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title={missing && !picked.length ? `Add ${missing} to get ideas` : `No new ${occasionLabel(occasion).toLowerCase()} outfit found`}
          text="Try another occasion, tag more pieces for this one, or check whether something is still marked as in the wash."
        >
          <LinkButton look="plain" href="/wardrobe">
            Open wardrobe
          </LinkButton>
        </Empty>
      )}
      {saving && <SaveOutfitDialog look={saving.items} occasion={occasion} onClose={() => setSaving(null)} />}
      {choosing && (
        <PieceDialog
          title="Which pieces must be in it?"
          initial={picked}
          action="Show outfits"
          onClose={() => setChoosing(false)}
          onSave={(ids) => {
            setPicked(ids);
            const shared = pieces(ids)[0]?.occasions ?? [];
            if (!shared.includes(occasion) && shared[0]) setOccasion(shared[0]);
          }}
        />
      )}
    </>
  );
}
