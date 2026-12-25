"use client";

import { Shuffle } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { demoItems } from "@/lib/demo";
import { suggest } from "@/lib/engine";
import { FlatLay, ItemImage } from "./pieces";
import { cx } from "./ui";

const RAIL = ["s2", "s6", "s4", "s10", "s0", "s9", "s13", "s8", "s5", "s12"];

/** Tap a garment on the rail and the real outfit engine styles it. */
export function Hero({ total, cta }: { total: number; cta: { href: string; label: string } }) {
  const [id, setId] = useState("s2");
  const [n, setN] = useState(0);
  const looks = useMemo(() => {
    const item = demoItems.find((i) => i.id === id)!;
    const occasion = item.occasions.includes("work") ? "work" : item.occasions[0];
    return suggest({ items: demoItems, entries: [], today: "2026-01-01", occasion, include: [id], seed: 3 }, 6);
  }, [id]);
  const look = looks[n % looks.length];

  return (
    <section className="overflow-hidden bg-wine px-5 text-white sm:px-8">
      <div className="mx-auto grid max-w-[1240px] gap-8 pt-8 pb-10 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-14 md:pt-12 md:pb-14">
        <div className="flex min-w-0 flex-col">
          <h1 className="text-[42px] leading-[1.02] font-extrabold tracking-tight sm:text-6xl">
            {demoItems.length} pieces. {total} outfits. Nothing new bought.
          </h1>
          <p className="mt-5 max-w-[48ch] text-lg text-[#f7e6eb]">WearWise turns the clothes you already own into outfits for today, next week and your next trip.</p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link href={cta.href} className="inline-flex min-h-12 items-center rounded-full bg-tang px-7 text-lg font-bold text-ink hover:bg-[#ff8147]">
              {cta.label}
            </Link>
          </div>
          <div className="mt-auto pt-10">
            <p className="mb-3 font-semibold">Tap a piece from this sample wardrobe to style it</p>
            <div className="relative pt-3">
              <span aria-hidden className="absolute inset-x-0 top-3 h-1.5 rounded-full bg-sky" />
              <ul className="flex [scrollbar-width:none] overflow-x-auto pt-0.5 pb-1">
                {RAIL.map((r) => {
                  const item = demoItems.find((i) => i.id === r)!;
                  return (
                    <li key={r} className="-mr-3 shrink-0 last:mr-0">
                      <button
                        type="button"
                        aria-label={`Style ${item.name}`}
                        aria-pressed={id === r}
                        onClick={() => {
                          setId(r);
                          setN(0);
                        }}
                        className={cx("block w-24 origin-top transition-transform sm:w-32", id === r ? "scale-[1.08]" : "opacity-85 hover:opacity-100")}
                      >
                        <svg viewBox="0 0 100 26" className="mx-auto -mb-2 w-16" fill="none" stroke={id === r ? "#ff6f2f" : "#f7e6eb"} strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                          <path d="M50 14V8a5 5 0 1 0-5-4M50 14 18 25M50 14l32 11" />
                        </svg>
                        <ItemImage item={item} className="w-full" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[520px] self-center">
          {look && <FlatLay items={look.items} className="rounded-3xl" />}
          <button type="button" onClick={() => setN((x) => x + 1)} className="absolute right-4 bottom-4 z-10 inline-flex min-h-11 items-center gap-2 rounded-full bg-wine px-5 font-semibold text-white hover:bg-wine-deep">
            <Shuffle className="size-[18px]" aria-hidden />
            Mix again
          </button>
        </div>
      </div>
    </section>
  );
}
