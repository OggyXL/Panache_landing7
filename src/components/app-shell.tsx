"use client";

import { BarChart3, CalendarDays, Layers, Luggage, Shirt, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Wardrobe } from "@/lib/types";
import { Logo } from "./logo";
import { useStore, useToday, WardrobeProvider } from "./store";
import { cx } from "./ui";

const NAV = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/wardrobe", label: "Wardrobe", icon: Shirt },
  { href: "/outfits", label: "Outfits", icon: Layers },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/trips", label: "Trips", icon: Luggage },
  { href: "/insights", label: "Insights", icon: BarChart3 },
];

export function AppShell({ initial, children }: { initial: Wardrobe; children: React.ReactNode }) {
  const path = usePathname();
  const today = useToday();
  const on = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <div className="min-h-dvh pb-[76px] lg:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="no-print bg-wine text-white">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/today" aria-label="WearWise, today">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden gap-1 lg:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on(n.href) ? "page" : undefined}
                className={cx("rounded-full px-4 py-2 text-[15px] font-semibold", on(n.href) ? "bg-white text-wine" : "hover:bg-wine-deep")}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <Link href="/insights" aria-label="Insights" className={cx("grid size-11 place-items-center rounded-full lg:hidden", on("/insights") ? "bg-white text-wine" : "hover:bg-wine-deep")}>
              <BarChart3 className="size-5" />
            </Link>
            <Link href="/account" aria-label="Account" className={cx("grid size-11 place-items-center rounded-full", on("/account") ? "bg-white text-wine" : "hover:bg-wine-deep")}>
              <UserRound className="size-5" />
            </Link>
          </div>
        </div>
      </header>
      {today ? (
        <WardrobeProvider initial={initial} today={today}>
          <main id="main" className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 sm:py-10">
            {children}
          </main>
          <Toasts />
        </WardrobeProvider>
      ) : (
        <main id="main" className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6" aria-busy="true">
          <div className="h-11 w-60 animate-pulse rounded-xl bg-sky-soft" />
          <div className="mt-6 h-[50vh] animate-pulse rounded-3xl bg-sky-soft" />
        </main>
      )}
      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.filter((n) => n.href !== "/insights").map((n) => (
          <Link key={n.href} href={n.href} aria-current={on(n.href) ? "page" : undefined} className={cx("flex flex-col items-center gap-0.5 pt-2 pb-2 text-[13px] font-semibold", on(n.href) ? "text-wine" : "text-mute")}>
            <span className={cx("grid h-7 w-12 place-items-center rounded-full", on(n.href) && "bg-sky")}>
              <n.icon className="size-5" aria-hidden />
            </span>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function Toasts() {
  const { toasts, dismiss } = useStore();
  return (
    <div role="status" aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 top-3 z-40 flex flex-col items-center gap-2 px-4 lg:top-auto lg:bottom-6">
      {toasts.map((t) => (
        <div key={t.id} className={cx("flex max-w-md items-center gap-4 rounded-2xl px-5 py-3 text-[15px] font-medium text-white shadow-lg", t.bad ? "bg-[#a3160f]" : "bg-ink")}>
          {t.text}
          {t.undo && (
            <button
              type="button"
              className="pointer-events-auto -my-1 min-h-9 font-bold text-[#ffb08a] underline"
              onClick={() => {
                dismiss(t.id);
                t.undo!();
              }}
            >
              Undo
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
