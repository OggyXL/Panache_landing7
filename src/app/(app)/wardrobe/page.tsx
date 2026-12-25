import type { Metadata } from "next";
import { WardrobeView } from "./view";

export const metadata: Metadata = { title: "Wardrobe" };

export default async function Page({ searchParams }: PageProps<"/wardrobe">) {
  const { show } = await searchParams;
  return <WardrobeView initialShow={show === "wash" || show === "archived" || show === "favourite" ? show : "all"} />;
}
