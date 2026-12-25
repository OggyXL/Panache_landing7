import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUserId } from "@/server/auth";

export const metadata: Metadata = { title: "Forgot password" };

export default async function Page() {
  if (await currentUserId()) redirect("/today");
  return <AuthForm mode="forgot" />;
}
