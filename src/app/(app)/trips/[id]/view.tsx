"use client";

import { CloudRain, Pencil, Plus, Printer, RefreshCw, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PieceDialog } from "@/components/dialogs";
import { FlatLay, ItemImage } from "@/components/pieces";
import { usePieces, useStore } from "@/components/store";
import { TripForm } from "@/components/trip-form";
import { Button, Chip, Confirm, cx, Empty, IconButton, inputClass, LinkButton, Modal, PageHead } from "@/components/ui";
import { degrees } from "@/components/weather";
import { CATEGORIES, OCCASIONS, type Occasion } from "@/lib/catalog";
import { formatDate } from "@/lib/dates";
import { coreKey } from "@/lib/engine";
import { packingIds, planTrip } from "@/lib/trips";
import type { Trip, TripDay } from "@/lib/types";

export function TripView({ id }: { id: string }) {
  const { trips, items, profile, update, remove, attempt, toast } = useStore();
  const pieces = usePieces();
  const router = useRouter();
  const [tab, setTab] = useState<"days" | "list">("days");
  const [dialog, setDialog] = useState<"edit" | "delete" | "replan" | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [round, setRound] = useState(1);
  const [gone, setGone] = useState(false);
  const trip = trips.find((t) => t.id === id);
  if (gone) return null;
  if (!trip)
    return (
      <Empty title="This trip isn't here" text="It may have been deleted.">
        <LinkButton href="/trips">Back to trips</LinkButton>
      </Empty>
    );

  const bag = pieces(packingIds(trip.days));
  const outfits = new Set(trip.days.map((d) => coreKey(pieces(d.itemIds))).filter(Boolean)).size;
  const save = (patch: Partial<Trip>) => attempt(() => update("trips", id, patch));
  /** Saving new days also unticks pieces that no longer come along. */
  const saveDays = (days: TripDay[]) => {
    const ids = new Set(packingIds(days));
    return save({ days, packed: trip.packed.filter((x) => ids.has(x)) });
  };
  /** Re-dresses the chosen days and leaves the others alone. */
  const redo = (which: (i: number) => boolean, days = trip.days, avoid: string[] = []) => {
    setRound((r) => r + 1);
    const inputs = days.map(({ itemIds, ...d }, i) => ({ ...d, keep: which(i) ? undefined : itemIds }));
    return saveDays(planTrip(items, inputs, trip.packLight, round, avoid));
  };

  return (
    <>
      <PageHead
        title={trip.name}
        sub={`${trip.destination && trip.destination !== trip.name ? `${trip.destination}. ` : ""}${formatDate(trip.days[0].date)} to ${formatDate(trip.days.at(-1)!.date)}`}
      >
        <Button look="plain" className="no-print" onClick={() => setDialog("edit")}>
          <Pencil />
          Edit
        </Button>
        <Button look="plain" className="no-print" onClick={() => setDialog("replan")}>
          <RefreshCw />
          Repack
        </Button>
        <IconButton label="Delete trip" className="no-print" onClick={() => setDialog("delete")}>
          <Trash2 />
        </IconButton>
      </PageHead>

      <section className="mb-7 overflow-hidden rounded-3xl bg-wine text-white">
        <p className="px-5 pt-5 font-display text-3xl leading-tight font-extrabold sm:px-7 sm:pt-6 sm:text-4xl">
          {bag.length} pieces, {outfits} {outfits === 1 ? "outfit" : "different outfits"}
        </p>
        <div className="m-4 flex flex-wrap gap-2 rounded-2xl bg-sky p-3 sm:m-5">
          {bag.map((i) => (
            <span key={i.id} title={i.name} className="isolate size-14 sm:size-20">
              <ItemImage item={i} alt={i.name} className="size-full" />
            </span>
          ))}
          {!bag.length && <span className="p-3 text-ink">Nothing to pack yet. Add a top and a bottom, or a dress, then repack.</span>}
        </div>
      </section>

      <div className="no-print mb-5 flex gap-2" role="group" aria-label="Show">
        <Chip on={tab === "days"} onClick={() => setTab("days")}>
          Day by day
        </Chip>
        <Chip on={tab === "list"} onClick={() => setTab("list")}>
          Packing list
        </Chip>
      </div>

      {tab === "days" ? (
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {trip.days.map((d, i) => (
            <li key={d.date} className="min-w-0 rounded-3xl bg-sky-soft p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold">{formatDate(d.date)}</h2>
                <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                  {degrees(d.high, profile.fahrenheit)} / {degrees(d.low, profile.fahrenheit)}
                  <button
                    type="button"
                    aria-pressed={d.rain}
                    aria-label={`Rain on ${formatDate(d.date)}`}
                    title={d.rain ? "Rain. Tap if it will be dry." : "Dry. Tap if it will rain."}
                    onClick={() => redo((n) => n === i, trip.days.map((x, n) => (n === i ? { ...x, rain: !x.rain } : x)))}
                    className={cx("grid size-10 place-items-center rounded-full", d.rain ? "bg-wine text-white" : "bg-white text-mute")}
                  >
                    <CloudRain className="size-5" aria-hidden />
                  </button>
                </span>
              </div>
              <select
                aria-label={`Occasion on ${formatDate(d.date)}`}
                value={d.occasion}
                onChange={(e) => redo((n) => n === i, trip.days.map((x, n) => (n === i ? { ...x, occasion: e.target.value as Occasion } : x)))}
                className={cx(inputClass, "mt-2")}
              >
                {OCCASIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <FlatLay items={pieces(d.itemIds)} className="mt-3 rounded-2xl" />
              <p className="mt-2 text-sm text-mute">
                {pieces(d.itemIds)
                  .map((x) => x.name)
                  .join(", ") || "No outfit yet"}
              </p>
              <div className="mt-1 -ml-2 flex">
                <Button look="quiet" className="px-3" onClick={() => redo((n) => n === i, trip.days, [coreKey(pieces(d.itemIds))])}>
                  <RefreshCw />
                  Another
                </Button>
                <Button look="quiet" className="px-3" onClick={() => setEditing(i)}>
                  <Pencil />
                  Choose
                </Button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <PackingList trip={trip} save={save} />
      )}

      {editing !== null && (
        <PieceDialog
          title={formatDate(trip.days[editing].date)}
          initial={trip.days[editing].itemIds}
          action="Use these"
          onClose={() => setEditing(null)}
          onSave={(itemIds) => saveDays(trip.days.map((d, n) => (n === editing ? { ...d, itemIds } : d)))}
        />
      )}
      {dialog === "edit" && (
        <Modal title="Edit trip" onClose={() => setDialog(null)} wide>
          <TripForm trip={trip} onDone={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === "replan" && (
        <Modal title="Repack from scratch" onClose={() => setDialog(null)}>
          <p className="text-mute">Every day gets a new outfit. Your own list items stay.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {[true, false].map((light) => (
              <Button
                key={String(light)}
                look={light === trip.packLight ? "main" : "plain"}
                onClick={() => {
                  setDialog(null);
                  setRound((r) => r + 1);
                  const days = planTrip(items, trip.days.map(({ itemIds: _, ...d }) => d), light, round);
                  const ids = new Set(packingIds(days));
                  save({ packLight: light, days, packed: trip.packed.filter((x) => ids.has(x)) });
                }}
              >
                {light ? "Pack light" : "More variety"}
              </Button>
            ))}
          </div>
        </Modal>
      )}
      {dialog === "delete" && (
        <Confirm
          title={`Delete ${trip.name}?`}
          text="The packing list and day plan go. Outfits you logged as worn stay in your calendar."
          action="Delete trip"
          onClose={() => setDialog(null)}
          onYes={() =>
            attempt(async () => {
              await remove("trips", id);
              setGone(true);
              toast("Trip deleted");
              router.replace("/trips");
            })
          }
        />
      )}
    </>
  );
}

function PackingList({ trip, save }: { trip: Trip; save: (p: Partial<Trip>) => Promise<boolean> }) {
  const bag = usePieces()(packingIds(trip.days));
  const [text, setText] = useState("");
  const packed = new Set(trip.packed);
  const done = bag.filter((i) => packed.has(i.id)).length + trip.extras.filter((e) => e.packed).length;
  const total = bag.length + trip.extras.length;
  const row = "flex min-h-14 flex-1 cursor-pointer items-center gap-3 min-w-0";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <p className="text-lg font-extrabold tabular-nums">
          {done} of {total} packed
        </p>
        <progress value={done} max={total || 1} aria-label="Packed" className="h-3 min-w-32 flex-1 overflow-hidden rounded-full [&::-moz-progress-bar]:bg-wine [&::-webkit-progress-bar]:bg-sky [&::-webkit-progress-value]:bg-wine" />
        <Button look="plain" className="no-print" onClick={() => window.print()}>
          <Printer />
          Print
        </Button>
      </div>
      <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
        <div className="grid content-start gap-6">
          {CATEGORIES.filter((c) => bag.some((i) => i.category === c.id)).map((c) => (
            <section key={c.id}>
              <h2 className="border-b-2 border-wine pb-1 text-lg font-extrabold">{c.label}</h2>
              <ul className="divide-y divide-line">
                {bag
                  .filter((i) => i.category === c.id)
                  .map((i) => {
                    const days = trip.days.filter((d) => d.itemIds.includes(i.id)).length;
                    return (
                      <li key={i.id} className="flex">
                        <label className={row}>
                          <input
                            type="checkbox"
                            checked={packed.has(i.id)}
                            onChange={(e) => save({ packed: e.target.checked ? [...trip.packed, i.id] : trip.packed.filter((x) => x !== i.id) })}
                            className="size-6 shrink-0 accent-wine"
                          />
                          <span className="isolate size-11 shrink-0">
                            <ItemImage item={i} className="size-full" />
                          </span>
                          <span className={cx("min-w-0 flex-1 font-medium", packed.has(i.id) && "text-mute line-through")}>{i.name}</span>
                          <span className="shrink-0 text-sm text-mute">
                            {i.inWash ? "In the wash" : `${days} ${days === 1 ? "day" : "days"}`}
                          </span>
                        </label>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
        <section>
          <h2 className="border-b-2 border-wine pb-1 text-lg font-extrabold">Everything else</h2>
          <ul className="divide-y divide-line">
            {trip.extras.map((x) => (
              <li key={x.id} className="flex items-center">
                <label className={row}>
                  <input
                    type="checkbox"
                    checked={x.packed}
                    onChange={(e) => save({ extras: trip.extras.map((y) => (y.id === x.id ? { ...y, packed: e.target.checked } : y)) })}
                    className="size-6 shrink-0 accent-wine"
                  />
                  <span className={cx("min-w-0 font-medium break-words", x.packed && "text-mute line-through")}>{x.label}</span>
                </label>
                <IconButton label={`Remove ${x.label}`} className="no-print" onClick={() => save({ extras: trip.extras.filter((y) => y.id !== x.id) })}>
                  <X />
                </IconButton>
              </li>
            ))}
          </ul>
          <form
            className="no-print mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const label = text.trim();
              if (!label) return;
              setText("");
              save({ extras: [...trip.extras, { id: crypto.getRandomValues(new Uint32Array(2)).join(""), label, packed: false }] });
            }}
          >
            <input aria-label="Add something to pack" placeholder="Add something to pack" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} className={inputClass} />
            <Button type="submit" disabled={trip.extras.length >= 60} className="shrink-0">
              <Plus />
              Add
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
