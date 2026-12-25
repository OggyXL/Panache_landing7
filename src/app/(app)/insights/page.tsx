"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ItemImage, ItemTile } from "@/components/pieces";
import { StartPanel } from "@/components/start-panel";
import { useStore } from "@/components/store";
import { Chip, PageHead } from "@/components/ui";
import { ago } from "@/lib/dates";
import { countOutfits } from "@/lib/engine";
import { money } from "@/lib/money";
import { costPerWear, forgotten, NO_USAGE, summary, usageMap } from "@/lib/stats";

const WINDOWS = [
  [30, "30 days"],
  [90, "3 months"],
  [365, "12 months"],
] as const;

export default function InsightsPage() {
  const { items, entries, today, profile } = useStore();
  const [days, setDays] = useState<number>(90);
  const s = useMemo(() => summary(items, entries, today, days), [items, entries, today, days]);
  const total = useMemo(() => countOutfits(items), [items]);
  const usage = useMemo(() => usageMap(entries), [entries]);
  const idle = useMemo(() => forgotten(items, entries, today), [items, entries, today]);
  if (!items.length)
    return (
      <>
        <PageHead title="Insights" />
        <StartPanel />
      </>
    );
  const top = s.ranked.filter((r) => r.count).slice(0, 8);
  const most = top[0]?.count ?? 1;
  const value = items
    .filter((i) => i.cost !== null && i.cost > 0 && !i.archived)
    .map((item) => ({ item, u: usage.get(item.id) ?? NO_USAGE }))
    .map((x) => ({ ...x, per: costPerWear(x.item, x.u)! }))
    .sort((a, b) => a.per - b.per);
  const spent = value.reduce((n, x) => n + x.item.cost!, 0);
  const shown = value.length > 10 ? [...value.slice(0, 5), ...value.slice(-5)] : value;

  return (
    <>
      <PageHead title="Insights" sub="How much of your wardrobe you really use.">
        <div role="group" aria-label="Period" className="flex gap-2">
          {WINDOWS.map(([n, label]) => (
            <Chip key={n} on={days === n} onClick={() => setDays(n)}>
              {label}
            </Chip>
          ))}
        </div>
      </PageHead>

      <section className="grid overflow-hidden rounded-3xl md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="bg-wine p-6 text-white sm:p-8">
          <p className="font-display text-7xl leading-none font-extrabold tabular-nums sm:text-8xl">{Math.round(s.share * 100)}%</p>
          <p className="mt-3 text-lg">
            of your wardrobe worn: {s.used} of {s.pieces} pieces.
          </p>
          <div className="mt-6 grid gap-3">
            {s.byCategory.map((c) => (
              <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] items-center gap-3">
                <span className="truncate text-[15px]">{c.label}</span>
                <span className="h-3 rounded-full bg-white/20">
                  <span className="block h-full rounded-full bg-sky" style={{ width: `${(c.used / c.total) * 100}%` }} />
                </span>
                <span className="w-14 text-right text-[15px] tabular-nums">
                  {c.used} of {c.total}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid content-center gap-6 bg-sky p-6 sm:p-8">
          <dl className="grid gap-6">
          <div>
            <dt>Outfits your clothes can make</dt>
            <dd className="font-display text-5xl font-extrabold tabular-nums">{total.toLocaleString("en-GB")}</dd>
          </div>
          <div>
            <dt>Different outfits you wore</dt>
            <dd className="font-display text-5xl font-extrabold tabular-nums">{s.combos}</dd>
          </div>
          <div>
            <dt>Days logged</dt>
            <dd className="font-display text-5xl font-extrabold tabular-nums">{s.daysLogged}</dd>
          </div>
          </dl>
          <Link href="/outfits?tab=ideas" className="font-semibold text-wine underline">
            Find a combination you haven&apos;t tried
          </Link>
        </div>
      </section>

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="mb-4 text-2xl font-extrabold">Most worn</h2>
          {top.length ? (
            <ol className="grid gap-2">
              {top.map(({ item, count }) => (
                <li key={item.id}>
                  <Link href={`/wardrobe/${item.id}`} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl p-1 hover:bg-sky-soft">
                    <span className="isolate size-11 rounded-lg bg-sky-soft p-1">
                      <ItemImage item={item} className="size-full" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.name}</span>
                      <span className="mt-1 block h-2 rounded-full bg-wine" style={{ width: `${(count / most) * 100}%` }} />
                    </span>
                    <span className="font-bold tabular-nums">{count}×</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-2xl bg-sky-soft p-5 text-mute">Nothing logged in this period. Tap “Wear this” on Today, or fill in past days on the calendar.</p>
          )}
        </section>
        <section>
          <h2 className="mb-1 text-2xl font-extrabold">Cost per wear</h2>
          <p className="mb-4 text-mute">{value.length ? `${money(spent, profile.currency)} of clothes with a price. All wears count.` : "Price divided by wears."}</p>
          {value.length ? (
            <table className="w-full text-left text-[15px]">
              <thead className="border-b-2 border-wine text-sm text-mute">
                <tr>
                  <th className="py-2 font-semibold">Piece</th>
                  <th className="py-2 text-right font-semibold">Worn</th>
                  <th className="py-2 text-right font-semibold">Per wear</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map(({ item, u, per }) => (
                  <tr key={item.id}>
                    <td className="max-w-0 truncate py-2.5 pr-3 font-medium">
                      <Link href={`/wardrobe/${item.id}`} className="underline-offset-4 hover:underline">
                        {item.name}
                      </Link>
                    </td>
                    <td className="w-16 py-2.5 text-right tabular-nums">{u.count}×</td>
                    <td className="w-28 py-2.5 text-right font-bold tabular-nums">{money(per, profile.currency)}</td>
                  </tr>
                ))}
              </tbody>
              {value.length > 10 && <caption className="caption-bottom pt-2 text-left text-sm text-mute">Your five best and five worst values.</caption>}
            </table>
          ) : (
            <p className="rounded-2xl bg-sky-soft p-5 text-mute">Add a price to a piece to see what each wear costs you.</p>
          )}
        </section>
      </div>

      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Waiting their turn</h2>
        <p className="mt-1 mb-4 text-mute">
          {idle.length ? `${idle.length} ${idle.length === 1 ? "piece" : "pieces"} unworn for a month or more. Open one for new outfits with it, or archive it.` : "Nothing has gone unworn for a month. Well used!"}
        </p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {idle.slice(0, 12).map(({ item, last }) => (
            <ItemTile key={item.id} item={item} note={last ? `Worn ${ago(last, today)}` : "Not worn yet"} />
          ))}
        </div>
      </section>
    </>
  );
}
