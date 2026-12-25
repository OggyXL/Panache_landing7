import type { Metadata } from "next";
import { isISODate } from "@/lib/dates";
import { CalendarView } from "./view";

export const metadata: Metadata = { title: "Calendar" };

export default async function Page({ searchParams }: PageProps<"/calendar">) {
  const { date } = await searchParams;
  const d = typeof date === "string" && isISODate(date) ? date : null;
  return <CalendarView key={d ?? ""} initial={d} />;
}
