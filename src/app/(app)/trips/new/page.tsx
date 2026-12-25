import type { Metadata } from "next";
import { TripForm } from "@/components/trip-form";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Plan a trip" };

export default function Page() {
  return (
    <div className="max-w-3xl">
      <PageHead title="Plan a trip" />
      <TripForm />
    </div>
  );
}
