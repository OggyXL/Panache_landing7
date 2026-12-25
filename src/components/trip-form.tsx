"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { messageOf } from "@/lib/api";
import type { Occasion } from "@/lib/catalog";
import { addDays, dateRange, daysBetween } from "@/lib/dates";
import { defaultExtras, packingIds, planTrip, type DayInput } from "@/lib/trips";
import type { Place, Trip } from "@/lib/types";
import { useStore } from "./store";
import { Button, Check, Chip, cx, Field, inputClass, OccasionPicker } from "./ui";
import { FEELS, fetchForecast, PlaceSearch } from "./weather";

/** Creates a trip, or changes an existing one while keeping the outfits of days that stay. */
export function TripForm({ trip, onDone }: { trip?: Trip; onDone?: () => void }) {
  const { today, items, create, update, toast } = useStore();
  const router = useRouter();
  const [name, setName] = useState(trip?.name ?? "");
  const [destination, setDestination] = useState(trip?.destination ?? "");
  const [place, setPlace] = useState<Place | null>(null);
  const [start, setStart] = useState(trip?.days[0].date ?? addDays(today, 7));
  const [end, setEnd] = useState(trip?.days.at(-1)!.date ?? addDays(today, 10));
  const [occasion, setOccasion] = useState<Occasion>("casual");
  const [light, setLight] = useState(trip?.packLight ?? true);
  const [feel, setFeel] = useState("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const count = start && end ? daysBetween(start, end) + 1 : 0;
  const dateError = start && end && count < 1 ? "The trip ends before it starts" : count > 30 ? "Trips can be up to 30 days" : undefined;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const dates = dateRange(start, end);
      let note = "";
      const forecast =
        feel === "auto" && place
          ? await fetchForecast(place, start, end).catch(() => {
              note = "The forecast wasn't available, so days are set to mild. You can change them.";
              return null;
            })
          : null;
      const manual = FEELS.find((f) => f.id === feel);
      const old = new Map(trip?.days.map((d) => [d.date, d]));
      const days: DayInput[] = dates.map((date) => {
        const was = old.get(date);
        const f = forecast?.[date];
        const w = manual ? { high: manual.high, low: manual.low, rain: false } : f ? { high: f.high, low: f.low, rain: f.rain } : was ? { high: was.high, low: was.low, rain: was.rain } : { high: 21, low: 14, rain: false };
        return { date, occasion: was?.occasion ?? occasion, ...w, keep: was?.itemIds };
      });
      const planned = planTrip(items, days, light);
      const data = { name: name.trim() || destination.split(",")[0].trim() || "Trip", destination: destination.trim(), packLight: light, days: planned };
      if (note) toast(note);
      if (trip) {
        const ids = new Set(packingIds(planned));
        await update("trips", trip.id, { ...data, packed: trip.packed.filter((id) => ids.has(id)) });
        toast("Trip updated");
        onDone?.();
      } else {
        const row = await create("trips", { ...data, packed: [], extras: defaultExtras(days) });
        router.push(`/trips/${row.id}`);
      }
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Where to?" hint="Pick a place from the list to use its weather">
          {(p) => (
            <PlaceSearch
              {...p}
              value={destination}
              onPick={(pl, text) => {
                setPlace(pl);
                setDestination(text);
              }}
            />
          )}
        </Field>
        <Field label="Trip name" hint="Optional">
          {(p) => <input {...p} value={name} maxLength={80} placeholder={destination.split(",")[0] || "Long weekend"} onChange={(e) => setName(e.target.value)} className={inputClass} />}
        </Field>
        <Field label="First day">
          {(p) => (
            <input
              {...p}
              type="date"
              required
              value={start}
              onChange={(e) => {
                const v = e.target.value;
                // Moving the start moves the whole trip.
                if (v && start && end && !trip) setEnd(addDays(v, Math.max(0, daysBetween(start, end))));
                setStart(v);
              }}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Last day" error={dateError}>
          {(p) => <input {...p} type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />}
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Weather</legend>
        <div className="flex flex-wrap gap-2">
          <Chip on={feel === "auto"} onClick={() => setFeel("auto")}>
            {place ? "Use the forecast" : trip ? "Keep as it is" : "Forecast, or mild"}
          </Chip>
          {FEELS.map((f) => (
            <Chip key={f.id} on={feel === f.id} onClick={() => setFeel(f.id)}>
              {f.label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-sm text-mute">Beyond two weeks there is no forecast, so the same dates last year are used.</p>
      </fieldset>
      <div>
        <p className="mb-2 text-sm font-semibold">{trip ? "New days are mostly" : "Most days are"}</p>
        <OccasionPicker value={occasion} onChange={setOccasion} label="Most days are" />
        <p className="mt-2 text-sm text-mute">You can set each day separately afterwards.</p>
      </div>
      <Check label="Pack light: wear pieces more than once" checked={light} onChange={setLight} />
      {error && (
        <p role="alert" className="font-medium text-[#a3160f]">
          {error}
        </p>
      )}
      <Button type="submit" busy={busy} disabled={!!dateError || !start || !end} className={cx("justify-self-start")}>
        {busy ? "Packing…" : trip ? "Update trip" : "Plan my packing"}
      </Button>
    </form>
  );
}
