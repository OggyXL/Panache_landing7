"use client";

import { Check, ChevronLeft, ChevronRight, Luggage, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useDayActions } from "@/components/actions";
import { PieceDialog } from "@/components/dialogs";
import { FlatLay } from "@/components/pieces";
import { usePieces, useStore } from "@/components/store";
import { Button, cx, IconButton, Modal, OccasionPicker, PageHead } from "@/components/ui";
import { fetchForecast, useForecast } from "@/components/weather";
import { occasionLabel, type Occasion } from "@/lib/catalog";
import { addDays, dateRange, formatDate, parseISO, toISO, weekStart } from "@/lib/dates";
import { coreKey, suggestOrRelax } from "@/lib/engine";
import type { Entry } from "@/lib/types";

const weekday = (d: string): Occasion => ([0, 6].includes(parseISO(d).getDay()) ? "casual" : "work");

export function CalendarView({ initial }: { initial: string | null }) {
  const { today, entries, trips, items, profile, create, attempt, toast, remove } = useStore();
  const pieces = usePieces();
  const [day, setDay] = useState(initial ?? today);
  const [month, setMonth] = useState((initial ?? today).slice(0, 7));
  const [busy, setBusy] = useState(false);

  const first = `${month}-01`;
  const next = toISO(new Date(parseISO(first).getFullYear(), parseISO(first).getMonth() + 1, 1, 12));
  const cells = dateRange(weekStart(first), addDays(weekStart(addDays(next, -1)), 6));
  const byDate = useMemo(() => Map.groupBy(entries, (e) => e.date), [entries]);
  const tripDays = useMemo(() => new Map(trips.flatMap((t) => t.days.filter((d) => d.itemIds.length).map((d) => [d.date, { trip: t, day: d }] as const))), [trips]);
  const move = (n: number) => {
    const d = parseISO(first);
    setMonth(toISO(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)).slice(0, 7));
  };

  /** Fills the empty days of the coming week, never repeating an outfit. */
  async function planWeek() {
    setBusy(true);
    await attempt(async () => {
      const days = dateRange(today, addDays(today, 6)).filter((d) => !byDate.has(d) && !tripDays.has(d));
      if (!days.length) return toast("The next seven days already have outfits");
      const weather = profile.place ? await fetchForecast(profile.place, today, addDays(today, 6)).catch(() => null) : null;
      const planned: Entry[] = entries.filter((e) => e.date >= today);
      const made: string[] = [];
      for (const date of days) {
        // Treat planned outfits as worn so each day gets something different.
        const log = [...entries, ...planned].map((e) => ({ ...e, worn: true, date: e.date > date ? date : e.date }));
        const skip = new Set(planned.map((e) => coreKey(pieces(e.itemIds))));
        const occasion = weekday(date);
        const { looks } = suggestOrRelax({ items, entries: log, today: date, occasion, weather: weather?.[date], skip, seed: Number(date.slice(-2)) }, 1);
        if (!looks[0]) continue;
        const row = await create("entries", { date, itemIds: looks[0].items.map((i) => i.id), outfitId: null, occasion, worn: false });
        planned.push(row);
        made.push(row.id);
      }
      if (!made.length) throw new Error("There aren't enough clean clothes to plan with");
      toast(`${made.length} ${made.length === 1 ? "day" : "days"} planned`, {
        undo: () => attempt(async () => void (await Promise.all(made.map((id) => remove("entries", id))))),
      });
    });
    setBusy(false);
  }

  return (
    <>
      <PageHead title="Calendar" sub="Plan ahead, and look back at what you wore.">
        <Button busy={busy} disabled={!items.length} onClick={planWeek}>
          <Sparkles />
          Plan my week
        </Button>
      </PageHead>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section aria-label="Month">
          <div className="mb-3 flex items-center gap-1">
            <h2 className="flex-1 text-2xl font-extrabold">{formatDate(first, { month: "long", year: "numeric" })}</h2>
            {month !== today.slice(0, 7) && (
              <Button
                look="quiet"
                onClick={() => {
                  setMonth(today.slice(0, 7));
                  setDay(today);
                }}
              >
                Today
              </Button>
            )}
            <IconButton label="Previous month" onClick={() => move(-1)}>
              <ChevronLeft />
            </IconButton>
            <IconButton label="Next month" onClick={() => move(1)}>
              <ChevronRight />
            </IconButton>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm font-semibold text-mute sm:gap-2" aria-hidden="true">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="mt-1.5 grid grid-cols-7 gap-1 sm:gap-2">
            {cells.map((d) => {
              const list = byDate.get(d) ?? [];
              const main = list.find((e) => e.worn) ?? list[0];
              const trip = main ? undefined : tripDays.get(d);
              const ids = main?.itemIds ?? (trip ? trip.day.itemIds : null);
              const state = main ? (main.worn ? "worn" : "planned") : trip ? `packed for ${trip.trip.name}` : "no outfit";
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={d === day}
                  aria-current={d === today ? "date" : undefined}
                  aria-label={`${formatDate(d, { weekday: "long", day: "numeric", month: "long" })}, ${state}`}
                  onClick={() => setDay(d)}
                  className={cx(
                    "relative aspect-[4/6] min-w-0 overflow-hidden rounded-lg text-left sm:rounded-xl",
                    ids ? (main?.worn ? "bg-sky" : "bg-white ring-2 ring-sky ring-inset") : "bg-sky-soft/70 hover:bg-sky-soft",
                    d === day && "outline-3 outline-wine",
                  )}
                >
                  <span className={cx("absolute top-1 left-1 z-10 grid size-6 place-items-center rounded-full text-[13px] font-bold tabular-nums sm:size-7", d === today ? "bg-wine text-white" : cx(ids && "bg-white/85", !d.startsWith(month) && "text-mute"))}>
                    {Number(d.slice(8))}
                  </span>
                  {ids && <FlatLay items={pieces(ids)} tone="" className={cx("absolute inset-x-0 bottom-0", !d.startsWith(month) && "opacity-45")} />}
                </button>
              );
            })}
          </div>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute">
            <span className="inline-flex items-center gap-2">
              <span className="size-4 rounded bg-sky" /> Worn
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-4 rounded ring-2 ring-sky ring-inset" /> Planned
            </span>
          </p>
        </section>
        <DayPanel key={day} date={day} entries={byDate.get(day) ?? []} trip={tripDays.get(day)} />
      </div>
    </>
  );
}

function DayPanel({ date, entries, trip }: { date: string; entries: Entry[]; trip?: { trip: { id: string; name: string }; day: { itemIds: string[]; occasion: Occasion } } }) {
  const { today, update, remove, attempt, toast, create } = useStore();
  const { wear } = useDayActions();
  const pieces = usePieces();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const past = date <= today;
  return (
    <section aria-label={formatDate(date)} className="self-start rounded-3xl bg-sky-soft p-5 lg:sticky lg:top-5">
      <h2 className="text-2xl font-extrabold">{date === today ? "Today" : formatDate(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
      <div className="mt-4 grid gap-4">
        {entries.map((e) => {
          const look = pieces(e.itemIds);
          return (
            <article key={e.id} className="flex gap-4 rounded-2xl bg-white p-3">
              <FlatLay items={look} className="w-28 shrink-0 self-start rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {e.worn ? "Worn" : "Planned"}, {occasionLabel(e.occasion).toLowerCase()}
                </p>
                <p className="text-sm text-mute">{look.map((i) => i.name).join(", ")}</p>
                <div className="mt-1 -ml-2.5 flex flex-wrap items-center">
                  {!e.worn && past && (
                    <Button look="quiet" className="px-3" onClick={() => wear({ itemIds: e.itemIds, occasion: e.occasion, plan: e, date })}>
                      <Check />I wore this
                    </Button>
                  )}
                  <IconButton label="Change pieces" onClick={() => setEditing(e)}>
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label="Remove from calendar"
                    onClick={() =>
                      attempt(async () => {
                        const { id, ...copy } = e;
                        await remove("entries", id);
                        toast("Removed", { undo: () => attempt(() => create("entries", copy)) });
                      })
                    }
                  >
                    <Trash2 />
                  </IconButton>
                </div>
              </div>
            </article>
          );
        })}
        {!entries.length && trip && (
          <article className="flex gap-4 rounded-2xl bg-white p-3">
            <FlatLay items={pieces(trip.day.itemIds)} className="w-28 shrink-0 self-start rounded-xl" />
            <div className="min-w-0 flex-1">
              <Link href={`/trips/${trip.trip.id}`} className="inline-flex items-center gap-1.5 font-bold text-wine underline">
                <Luggage className="size-4 shrink-0" aria-hidden />
                {trip.trip.name}
              </Link>
              <p className="text-sm text-mute">
                {pieces(trip.day.itemIds)
                  .map((i) => i.name)
                  .join(", ")}
              </p>
              {past && (
                <Button look="quiet" className="-ml-2.5 px-3" onClick={() => wear({ itemIds: trip.day.itemIds, occasion: trip.day.occasion, date })}>
                  <Check />I wore this
                </Button>
              )}
            </div>
          </article>
        )}
        {!entries.length && !trip && <p className="text-mute">{past ? "Nothing logged. Add what you wore so your numbers stay true." : "Nothing planned yet."}</p>}
        <Button look={entries.length ? "plain" : "main"} onClick={() => setAdding(true)} className="justify-self-start">
          <Plus />
          {past ? "Log an outfit" : "Plan an outfit"}
        </Button>
      </div>
      {adding && <AddToDay date={date} onClose={() => setAdding(false)} />}
      {editing && (
        <PieceDialog
          title="Change pieces"
          initial={editing.itemIds}
          action="Save"
          onClose={() => setEditing(null)}
          onSave={(itemIds) => attempt(() => update("entries", editing.id, { itemIds, outfitId: null }))}
        />
      )}
    </section>
  );
}

function AddToDay({ date, onClose }: { date: string; onClose: () => void }) {
  const { today, items, entries, outfits, profile } = useStore();
  const { wear, plan } = useDayActions();
  const pieces = usePieces();
  const [occasion, setOccasion] = useState<Occasion>(weekday(date));
  const [picking, setPicking] = useState(false);
  const past = date <= today;
  const { data } = useForecast(past ? null : profile.place, date, date);
  const looks = useMemo(
    () => (past ? [] : suggestOrRelax({ items, entries, today: date, occasion, weather: data?.[date], seed: Number(date.slice(-2)) }, 4).looks),
    [past, items, entries, date, occasion, data],
  );
  const put = async (itemIds: string[], outfitId: string | null = null, as = occasion) => {
    if (await (past ? wear : plan)({ itemIds, occasion: as, outfitId, date })) onClose();
  };
  if (picking) return <PieceDialog title={past ? "What did you wear?" : "Pick the pieces"} initial={[]} action={past ? "Log it" : "Plan it"} onClose={() => setPicking(false)} onSave={(ids) => put(ids)} />;
  const saved = [...outfits].sort((a, b) => Number(b.occasion === occasion) - Number(a.occasion === occasion));
  return (
    <Modal title={`${past ? "Log" : "Plan"} ${formatDate(date)}`} onClose={onClose} wide>
      <OccasionPicker value={occasion} onChange={setOccasion} />
      <Button look="plain" className="mt-4" disabled={!items.length} onClick={() => setPicking(true)}>
        Pick pieces myself
      </Button>
      {!!looks.length && (
        <>
          <h3 className="mt-6 mb-3 text-lg font-extrabold">Suggested</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {looks.map((l) => (
              <button key={coreKey(l.items)} type="button" aria-label={l.items.map((i) => i.name).join(", ")} onClick={() => put(l.items.map((i) => i.id))} className="rounded-2xl hover:ring-3 hover:ring-wine">
                <FlatLay items={l.items} className="rounded-2xl" />
              </button>
            ))}
          </div>
        </>
      )}
      {!!saved.length && (
        <>
          <h3 className="mt-6 mb-3 text-lg font-extrabold">Your saved outfits</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {saved.map((o) => (
              <button key={o.id} type="button" onClick={() => put(o.itemIds, o.id, o.occasion)} className="min-w-0 text-left">
                <FlatLay items={pieces(o.itemIds)} className="rounded-2xl hover:ring-3 hover:ring-wine" />
                <span className="mt-1.5 block truncate text-sm font-semibold">{o.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {!looks.length && !saved.length && <p className="mt-6 text-mute">{items.length ? "No saved outfits yet. Pick the pieces yourself." : "Add some clothes first."}</p>}
    </Modal>
  );
}
