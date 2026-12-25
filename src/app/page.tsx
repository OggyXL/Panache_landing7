import Link from "next/link";
import { Hero } from "@/components/landing-hero";
import { FlatLay, ItemImage } from "@/components/pieces";
import { Logo } from "@/components/logo";
import { countOutfits } from "@/lib/engine";
import { demoDays, demoItems } from "@/lib/demo";
import { formatDate } from "@/lib/dates";
import { packingIds, planTrip } from "@/lib/trips";
import { currentUserId } from "@/server/auth";

export default async function Home() {
  const inside = !!(await currentUserId());
  const total = countOutfits(demoItems);
  const byId = new Map(demoItems.map((i) => [i.id, i]));
  const days = planTrip(demoItems, demoDays, true);
  const bag = packingIds(days).map((id) => byId.get(id)!);
  const cta = inside ? { href: "/today", label: "Open your wardrobe" } : { href: "/signup", label: "Start your wardrobe" };
  const button = "inline-flex min-h-12 items-center justify-center rounded-full px-7 text-lg font-bold";

  return (
    <>
      <header className="bg-wine px-5 text-white sm:px-8">
        <div className="mx-auto flex h-18 max-w-[1240px] items-center justify-between">
          <Logo />
          <nav className="flex items-center gap-2 font-semibold">
            {inside ? (
              <Link href="/today" className="rounded-full bg-white px-5 py-2.5 text-wine">
                Open wardrobe
              </Link>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-3 py-2.5 hover:bg-wine-deep sm:px-5">
                  Log in
                </Link>
                <Link href="/signup" className="rounded-full bg-white px-5 py-2.5 text-wine">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main>
        <Hero total={total} cta={cta} />

        <section className="px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto grid max-w-[1240px] items-center gap-10 md:grid-cols-2 md:gap-16">
            <div className="grid grid-cols-4 gap-3">
              {demoItems.slice(0, 12).map((i) => (
                <div key={i.id} className="aspect-square rounded-2xl bg-sky-soft p-[12%]">
                  <ItemImage item={i} className="size-full" />
                </div>
              ))}
            </div>
            <div>
              <h2 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">Photograph it once, find it in seconds</h2>
              <p className="mt-5 max-w-[52ch] text-lg">
                Add a batch of photos and WearWise lifts each piece off a plain background and reads its colour. Sort by category, occasion or your own labels, and mark what&apos;s in the wash.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-sky px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto grid max-w-[1240px] items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] md:gap-16">
            <div>
              <h2 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">
                {days.length} days away, {bag.length}&nbsp;pieces in the bag
              </h2>
              <p className="mt-5 max-w-[52ch] text-lg">Give a place and dates. The trip planner looks up the weather, dresses every day from as few pieces as it can, and writes the packing list.</p>
            </div>
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {days.map((d) => (
                <li key={d.date}>
                  <FlatLay items={d.itemIds.map((id) => byId.get(id)!)} tone="bg-white" className="rounded-2xl" />
                  <p className="mt-2 font-bold">{formatDate(d.date, { weekday: "long" })}</p>
                  <p className="text-sm">
                    {d.high}°{d.rain ? ", rain" : ""}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto grid max-w-[1240px] gap-10 md:grid-cols-3">
            {[
              ["A suggestion every morning", "Three outfits that fit the weather and your day, leaning towards clothes that have been resting. Swap any piece you don't fancy."],
              ["A record of what you wear", "One tap logs the day. See how much of your wardrobe you use, what each wear costs, and which pieces are waiting their turn."],
              ["Yours alone", "Photos and clothes are visible only to you. Download everything, or delete it all, whenever you like."],
            ].map(([h, p]) => (
              <div key={h} className="border-t-4 border-wine pt-5">
                <h3 className="text-2xl font-extrabold">{h}</h3>
                <p className="mt-2 text-lg">{p}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-wine px-5 py-16 text-center text-white sm:py-20">
          <h2 className="mx-auto max-w-[18ch] text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">Your next outfit is already in there</h2>
          <Link href={cta.href} className={`${button} mt-8 bg-tang text-ink hover:bg-[#ff8147]`}>
            {cta.label}
          </Link>
        </section>
      </main>
      <footer className="bg-wine-deep px-5 py-8 text-white sm:px-8">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4">
          <Logo />
          <p className="text-[15px]">
            Weather by{" "}
            <a href="https://open-meteo.com/" className="underline">
              Open-Meteo
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
