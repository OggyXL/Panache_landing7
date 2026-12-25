import type { Metadata } from "next";
import { OutfitEditor } from "@/components/outfit-editor";
import { OCCASION_IDS, type Occasion } from "@/lib/catalog";

export const metadata: Metadata = { title: "Build an outfit" };

export default async function Page({ searchParams }: PageProps<"/outfits/new">) {
  const { items, occasion } = await searchParams;
  return (
    <OutfitEditor
      initialIds={typeof items === "string" ? items.split(",").slice(0, 20) : []}
      initialOccasion={OCCASION_IDS.includes(occasion as Occasion) ? (occasion as Occasion) : undefined}
    />
  );
}
