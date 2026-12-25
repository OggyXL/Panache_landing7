import type { Metadata } from "next";
import { TripView } from "./view";

export const metadata: Metadata = { title: "Trip" };

export default async function Page({ params }: PageProps<"/trips/[id]">) {
  const { id } = await params;
  return <TripView key={id} id={id} />;
}
