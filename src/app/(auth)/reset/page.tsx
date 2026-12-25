import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "New password", referrer: "no-referrer", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/reset">) {
  const { token } = await searchParams;
  return <AuthForm mode="reset" token={typeof token === "string" ? token : ""} />;
}
