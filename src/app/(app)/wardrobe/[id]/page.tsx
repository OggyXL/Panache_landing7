import type { Metadata } from "next";
import { ItemView } from "./view";

export const metadata: Metadata = { title: "Piece" };

export default async function Page({ params }: PageProps<"/wardrobe/[id]">) {
  const { id } = await params;
  return <ItemView key={id} id={id} />;
}
