"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { ItemImage } from "@/components/pieces";
import { StartPanel } from "@/components/start-panel";
import { usePieces, useStore } from "@/components/store";
import { Empty, LinkButton, PageHead } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { packingIds } from "@/lib/trips";
import type { Trip } from "@/lib/types";

export default function TripsPage() {
  const { trips, items, today } = useStore();
  const end = (t: Trip) => t.days.at(-1)!.date;
  const start = (t: Trip) => t.days[0].date;
  const coming = trips.filter((t) => end(t) >= today).sort((a, b) => start(a).localeCompare(start(b)));
  const past = trips.filter((t) => end(t) < today).sort((a, b) => start(b).localeCompare(start(a)));
  return (
    <>
      <PageHead title="Trips" sub="An outfit for every day from the fewest pieces, with a packing list to tick off.">
        {!!items.length && (
          <LinkButton href="/trips/new">
            <Plus />
            Plan a trip
          </LinkButton>
        )}
      </PageHead>
      {!items.length ? (
        <StartPanel />
      ) : !trips.length ? (
        <Empty title="No trips yet" text="Say where and when. WearWise checks the weather and packs from your own wardrobe.">
          <LinkButton href="/trips/new">Plan a trip</LinkButton>
        </Empty>
      ) : (
        <div className="grid gap-10">
          {[
            ["Coming up", coming],
            ["Past trips", past],
          ].map(([title, list]) =>
            (list as Trip[]).length ? (
              <section key={title as string}>
                <h2 className="mb-4 text-2xl font-extrabold">{title as string}</h2>
                <ul className="grid gap-4 md:grid-cols-2">
                  {(list as Trip[]).map((t) => (
                    <TripCard key={t.id} trip={t} />
                  ))}
                </ul>
              </section>
            ) : null,
          )}
        </div>
      )}
    </>
  );
}

function TripCard({ trip }: { trip: Trip }) {
  const look = usePieces()(packingIds(trip.days));
  const packed = trip.packed.length + trip.extras.filter((e) => e.packed).length;
  const total = look.length + trip.extras.length;
  return (
    <li>
      <Link href={`/trips/${trip.id}`} className="block rounded-3xl bg-wine p-5 text-white hover:bg-wine-deep">
        <h3 className="truncate text-2xl font-extrabold">{trip.name}</h3>
        <p className="text-[#f3dbe2]">
          {formatDate(trip.days[0].date)} to {formatDate(trip.days.at(-1)!.date)}
        </p>
        <div className="mt-4 flex gap-1.5 overflow-hidden rounded-2xl bg-sky p-2">
          {look.slice(0, 9).map((i) => (
            <span key={i.id} className="isolate size-14 shrink-0">
              <ItemImage item={i} className="size-full" />
            </span>
          ))}
        </div>
        <p className="mt-3 font-semibold">
          {look.length} pieces for {trip.days.length} {trip.days.length === 1 ? "day" : "days"}. {packed} of {total} packed.
        </p>
      </Link>
    </li>
  );
}
