import type { Metadata } from "next";
import { OutfitEditor } from "@/components/outfit-editor";

export const metadata: Metadata = { title: "Outfit" };

export default async function Page({ params }: PageProps<"/outfits/[id]">) {
  const { id } = await params;
  return <OutfitEditor key={id} outfitId={id} />;
}
