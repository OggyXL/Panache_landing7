import type { Metadata } from "next";
import { OutfitsView } from "./view";

export const metadata: Metadata = { title: "Outfits" };

export default async function Page({ searchParams }: PageProps<"/outfits">) {
  const q = await searchParams;
  const withId = typeof q.with === "string" ? q.with : null;
  return <OutfitsView key={withId ?? ""} withId={withId} ideas={!!withId || q.tab === "ideas"} />;
}
