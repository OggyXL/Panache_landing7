import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { currentUserId } from "@/server/auth";
import { getWardrobe } from "@/server/repo";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  return <AppShell initial={await getWardrobe(userId)}>{children}</AppShell>;
}
