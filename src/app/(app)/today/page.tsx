"use client";

import { Bookmark, CalendarPlus, Check, CloudRain, MapPin, RefreshCw, Replace, WashingMachine } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useDayActions } from "@/components/actions";
import { DateDialog, SaveOutfitDialog, SwapDialog } from "@/components/dialogs";
import { FlatLay, ItemImage, ItemTile } from "@/components/pieces";
import { StartPanel } from "@/components/start-panel";
import { usePieces, useStore } from "@/components/store";
import { Button, Chip, cx, OccasionPicker, PageHead } from "@/components/ui";
import { degrees, FEELS, useForecast, useLocal } from "@/components/weather";
import { occasionLabel, type Occasion } from "@/lib/catalog";
import { formatDate, parseISO } from "@/lib/dates";
import { coreKey, missingForOutfits, suggestOrRelax } from "@/lib/engine";
import { forgotten } from "@/lib/stats";
import type { DayWeather, Entry, Item } from "@/lib/types";

export default function TodayPage() {
  const { items, today, profile, entries, trips } = useStore();
  const live = items.filter((i) => !i.archived);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const day = parseISO(today).getDay();
  const [occasion, setOccasion] = useState<Occasion>(day === 0 || day === 6 ? "casual" : "work");
  const { weather, strip } = useDayWeather();

  const mine = entries.filter((e) => e.date === today);
  const tripDay = trips.flatMap((t) => t.days.filter((d) => d.date === today && d.itemIds.length).map((d) => ({ trip: t, day: d })))[0];
  const fromTrip: Entry | null =
    tripDay && !mine.length ? { id: "", date: today, itemIds: tripDay.day.itemIds, outfitId: null, occasion: tripDay.day.occasion, worn: false } : null;

  return (
    <>
      <PageHead title={`${hello}, ${profile.name.split(" ")[0]}`} sub={formatDate(today, { weekday: "long", day: "numeric", month: "long" })} />
      {!live.length ? (
        <StartPanel />
      ) : (
        <div className="grid gap-8">
          {strip}
          {[...mine, ...(fromTrip ? [fromTrip] : [])].map((e) => (
            <DayCard key={e.id || "trip"} entry={e} tripName={e.id ? undefined : tripDay?.trip.name} />
          ))}
          <Suggestions occasion={occasion} setOccasion={setOccasion} weather={weather} another={mine.length > 0 || !!fromTrip} />
          <BringBack />
        </div>
      )}
    </>
  );
}

function useDayWeather(): { weather: DayWeather | null; strip: React.ReactNode } {
  const { profile, today } = useStore();
  const { data, error, loading } = useForecast(profile.place, today, today);
  const [feel, setFeel] = useLocal("ww-feel", "mild");
  const [wet, setWet] = useLocal("ww-wet", "");
  const real = data?.[today];
  const manual = FEELS.find((f) => f.id === feel) ?? FEELS[2];
  const deg = (c: number) => degrees(c, profile.fahrenheit);

  if (profile.place && loading) return { weather: null, strip: <div className="h-12 animate-pulse rounded-2xl bg-sky-soft" aria-label="Loading the weather" /> };
  if (real)
    return {
      weather: real,
      strip: (
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl bg-sky-soft px-5 py-3">
          <span className="text-xl font-extrabold tabular-nums">
            {deg(real.high)} <span className="font-medium text-mute">/ {deg(real.low)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {real.rain && <CloudRain className="size-5" aria-hidden />}
            {real.rain ? "Rain expected" : "Dry"}
          </span>
          <Link href="/account" className="inline-flex min-h-6 items-center gap-1 text-mute underline">
            <MapPin className="size-4" aria-hidden />
            {profile.place!.name.split(",")[0]}
          </Link>
        </p>
      ),
    };
  return {
    weather: { high: manual.high, low: manual.low, rain: !!wet },
    strip: (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-sky-soft px-5 py-3">
        <span className="font-semibold">{error ? "No forecast right now. How is it outside?" : "How is it outside?"}</span>
        <div role="group" aria-label="Temperature" className="flex flex-wrap gap-1.5">
          {FEELS.map((f) => (
            <Chip key={f.id} on={manual.id === f.id} onClick={() => setFeel(f.id)} className={manual.id === f.id ? "" : "bg-white"}>
              {f.label}
            </Chip>
          ))}
          <Chip on={!!wet} onClick={() => setWet(wet ? "" : "1")} className={wet ? "" : "bg-white"}>
            <CloudRain className="size-4" aria-hidden />
            Rain
          </Chip>
        </div>
        {!profile.place && (
          <Link href="/account" className="font-semibold text-wine underline">
            Set your city for a forecast
          </Link>
        )}
      </div>
    ),
  };
}

function DayCard({ entry, tripName }: { entry: Entry; tripName?: string }) {
  const { attempt, remove, update, toast } = useStore();
  const { wear } = useDayActions();
  const look = usePieces()(entry.itemIds);
  const washable = look.filter((i) => ["top", "bottom", "onepiece"].includes(i.category) && !i.inWash);
  const [busy, setBusy] = useState(false);
  return (
    <section className="flex flex-wrap items-center gap-5 rounded-3xl bg-wine p-4 text-white sm:p-5">
      <FlatLay items={look} className="w-28 shrink-0 rounded-2xl sm:w-36" />
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="text-2xl font-extrabold">{entry.worn ? "You're wearing this today" : tripName ? `Packed for today: ${tripName}` : "Planned for today"}</h2>
        <p className="mt-1 text-[#f3dbe2]">{look.map((i) => i.name).join(", ")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!entry.worn && (
            <Button
              look="accent"
              busy={busy}
              onClick={async () => {
                setBusy(true);
                await wear({ itemIds: entry.itemIds, occasion: entry.occasion, plan: entry.id ? entry : undefined });
                setBusy(false);
              }}
            >
              <Check />
              I wore this
            </Button>
          )}
          {entry.worn && !!washable.length && (
            <Button
              look="accent"
              onClick={() =>
                attempt(async () => {
                  await Promise.all(washable.map((i) => update("items", i.id, { inWash: true })));
                  toast(`${washable.map((i) => i.name).join(" and ")} put in the wash`);
                })
              }
            >
              <WashingMachine />
              Put clothes in the wash
            </Button>
          )}
          {entry.id && (
            <Button
              look="plain"
              onClick={() =>
                attempt(async () => {
                  await remove("entries", entry.id);
                  toast(entry.worn ? "Removed from your wear log" : "Plan removed");
                })
              }
            >
              {entry.worn ? "I didn't wear this" : "Remove plan"}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

function Suggestions({ occasion, setOccasion, weather, another }: { occasion: Occasion; setOccasion: (o: Occasion) => void; weather: DayWeather | null; another: boolean }) {
  const { items, entries, today } = useStore();
  const { wear } = useDayActions();
  const [round, setRound] = useState(0);
  const [choice, setChoice] = useState(0);
  const [swaps, setSwaps] = useState<Record<string, Item[]>>({});
  const [swapping, setSwapping] = useState<Item | null>(null);
  const [dialog, setDialog] = useState<"save" | "plan" | null>(null);
  const [busy, setBusy] = useState(false);

  // Three at a time: each round leaves out what the earlier rounds showed.
  const { looks, relaxed, wrapped } = useMemo(() => {
    const base = { items, entries, today, occasion, weather, seed: Number(today.replaceAll("-", "")) };
    const skip = new Set<string>();
    let out = suggestOrRelax({ ...base, skip }, 3);
    let back = false;
    for (let r = 0; r < round; r++) {
      out.looks.forEach((l) => skip.add(coreKey(l.items)));
      out = suggestOrRelax({ ...base, skip }, 3);
      if (!out.looks.length) {
        skip.clear();
        back = true;
        out = suggestOrRelax({ ...base, skip }, 3);
      }
    }
    return { ...out, wrapped: back };
  }, [items, entries, today, occasion, weather, round]);

  const missing = missingForOutfits(items);
  const index = Math.min(choice, looks.length - 1);
  const picked = looks[index];
  const key = picked ? coreKey(picked.items) : "";
  const live = new Map(items.map((i) => [i.id, i]));
  const look = (swaps[key] ?? picked?.items ?? []).flatMap((i) => live.get(i.id) ?? []);
  const pick = (o: Occasion) => {
    setOccasion(o);
    setRound(0);
    setChoice(0);
  };

  return (
    <section aria-labelledby="sug">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="sug" className="text-2xl font-extrabold">
          {another ? "Need another outfit?" : "What to wear"}
        </h2>
        <OccasionPicker value={occasion} onChange={pick} />
      </div>
      {!picked ? (
        <div className="rounded-3xl bg-sky-soft p-8">
          <p className="text-lg font-semibold">{missing ? `Add ${missing} to get outfits.` : "No outfit left for this occasion."}</p>
          <p className="mt-1 text-mute">Pieces in the wash are left out. Check the laundry filter if something is clean again.</p>
          <div className="mt-4 flex flex-wrap gap-4 font-semibold text-wine underline">
            <Link href="/wardrobe/add">Add clothes</Link>
            <Link href="/wardrobe?show=wash">See what&apos;s in the wash</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid overflow-hidden rounded-3xl bg-sky md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <FlatLay items={look} className="mx-auto w-full max-w-[480px]" tone="" />
            <div className="flex flex-col bg-sky-soft p-5 sm:p-7">
              {relaxed && <p className="mb-3 rounded-xl bg-white px-4 py-2.5 text-[15px]">Nothing complete is tagged {occasionLabel(occasion).toLowerCase()}, so this borrows from other occasions.</p>}
              {wrapped && <p className="mb-3 rounded-xl bg-white px-4 py-2.5 text-[15px]">You&apos;ve seen every outfit for this occasion. Starting over.</p>}
              {!swaps[key] && !!picked.reasons.length && (
                <ul className="mb-4 grid gap-1.5">
                  {picked.reasons.map((r) => (
                    <li key={r} className="flex gap-2 font-semibold">
                      <Check className="mt-0.5 size-5 shrink-0 text-wine" aria-hidden />
                      {r}
                    </li>
                  ))}
                </ul>
              )}
              <ul className="grid gap-1">
                {look.map((i) => (
                  <li key={i.id}>
                    <button type="button" onClick={() => setSwapping(i)} className="group flex w-full items-center gap-3 rounded-xl p-1.5 text-left hover:bg-white">
                      <span className="isolate size-12 shrink-0 rounded-lg bg-white p-1">
                        <ItemImage item={i} className="size-full" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{i.name}</span>
                      <span className="inline-flex items-center gap-1 pr-1 text-sm font-semibold text-wine">
                        <Replace className="size-4" aria-hidden />
                        Swap
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap gap-2 pt-6">
                <Button
                  busy={busy}
                  onClick={async () => {
                    setBusy(true);
                    await wear({ itemIds: look.map((i) => i.id), occasion });
                    setBusy(false);
                  }}
                >
                  <Check />
                  Wear this
                </Button>
                <Button look="plain" onClick={() => setDialog("plan")}>
                  <CalendarPlus />
                  Another day
                </Button>
                <Button look="plain" onClick={() => setDialog("save")}>
                  <Bookmark />
                  Save
                </Button>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {looks.map((l, i) => (
              <button
                key={coreKey(l.items)}
                type="button"
                aria-pressed={i === index}
                aria-label={`Option ${i + 1}: ${l.items.map((x) => x.name).join(", ")}`}
                onClick={() => setChoice(i)}
                className={cx("w-24 rounded-2xl sm:w-28", i === index ? "ring-3 ring-wine" : "opacity-80 hover:opacity-100")}
              >
                <FlatLay items={swaps[coreKey(l.items)] ?? l.items} className="rounded-2xl" />
              </button>
            ))}
            <Button
              look="quiet"
              onClick={() => {
                setRound((r) => r + 1);
                setChoice(0);
              }}
            >
              <RefreshCw />
              Show others
            </Button>
          </div>
        </>
      )}
      {swapping && (
        <SwapDialog
          item={swapping}
          look={look}
          onClose={() => setSwapping(null)}
          onPick={(n) => setSwaps((s) => ({ ...s, [key]: look.map((i) => (i.id === swapping.id ? n : i)) }))}
          onRemove={look.length > 1 ? () => setSwaps((s) => ({ ...s, [key]: look.filter((i) => i.id !== swapping.id) })) : undefined}
        />
      )}
      {dialog === "save" && <SaveOutfitDialog look={look} occasion={occasion} onClose={() => setDialog(null)} />}
      {dialog === "plan" && <DateDialog itemIds={look.map((i) => i.id)} occasion={occasion} onClose={() => setDialog(null)} />}
    </section>
  );
}

function BringBack() {
  const { items, entries, today } = useStore();
  const list = forgotten(items, entries, today)
    .filter((x) => x.item.category !== "accessory")
    .slice(0, 6);
  if (!list.length) return null;
  return (
    <section aria-labelledby="back">
      <h2 id="back" className="text-2xl font-extrabold">
        Bring these back
      </h2>
      <p className="mt-1 mb-4 text-mute">Unworn for a month or more. Open one to see new outfits with it.</p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {list.map(({ item, last, idle }) => (
          <ItemTile key={item.id} item={item} href={`/outfits?with=${item.id}`} note={last ? `${idle} days ago` : "Not worn yet"} />
        ))}
      </div>
    </section>
  );
}
